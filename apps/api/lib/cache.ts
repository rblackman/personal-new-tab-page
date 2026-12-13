import { getCache } from "@vercel/functions";
import "server-only";
import { timeLeft } from "./deadline";

// Vercel's Runtime Cache is shared by every function instance in a region, so a cold
// start no longer means a fresh upstream request. Outside Vercel it falls back to memory.
const runtimeCache = getCache({ namespace: "spurs-api-v1" });

/** Keep data this long past its freshness, so it can be served when upstream fails. */
const keepStaleSeconds = 7 * 24 * 60 * 60;
/** After a failed refresh, serve stale data this long before trying upstream again. */
const retryAfterErrorSeconds = 15 * 60;
/** How long one instance may hold the right to refresh a key. */
const leaseSeconds = 60;
/** How long to wait after claiming a lease before checking that the claim stuck. */
const leaseSettleMs = 250;
/** How long an instance that lost the lease waits for the winner's data, cut to the request's
 * deadline (see deadline.ts). */
const followerWaitMs = 3_500;
const followerPollMs = 500;

type Lease = { key: string; token: string };

type Entry<T> = {
	value: T;
	fetchedAt: number;
	freshUntil: number;
	retryAfter: number | null;
};

export type Cached<T> = {
	value: T;
	/** When upstream returned this data (ms since epoch). */
	fetchedAt: number;
	/** When it's worth asking for new data (ms since epoch). */
	refreshAt: number;
	stale: boolean;
};

// Per instance: a backup when the runtime cache can't be reached, and one upstream
// request per key at a time.
const localValues = new Map<string, unknown>();
const inFlight = new Map<string, Promise<Cached<unknown>>>();

export async function readValue<T>(key: string): Promise<T | null> {
	try {
		const value = await runtimeCache.get(key);
		if (value !== null && value !== undefined) {
			return value as T;
		}
	} catch (error) {
		console.warn("Runtime cache read failed", { key, error });
	}

	return (localValues.get(key) as T | undefined) ?? null;
}

export async function writeValue(key: string, value: unknown, ttlSeconds: number): Promise<void> {
	localValues.set(key, value);
	try {
		await runtimeCache.set(key, value, { ttl: Math.max(60, Math.ceil(ttlSeconds)), name: key });
	} catch (error) {
		console.warn("Runtime cache write failed", { key, error });
	}
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Claims the right to refresh `key` across instances, so a burst of requests from several browsers
 * costs one upstream call instead of one per instance. The runtime cache has no atomic write, so
 * this writes a token, waits, and reads it back: of claims that overlap, only the last one written
 * reads its own token. When the cache can't be reached, it claims, so a refresh is never blocked.
 *
 * Leases skip the local fallback in `readValue`, which never expires and would hold them for good.
 */
async function claimLease(key: string): Promise<Lease | null> {
	const leaseKey = `lease:${key}`;
	const token = crypto.randomUUID();
	try {
		if (await runtimeCache.get(leaseKey)) {
			return null;
		}
		await runtimeCache.set(leaseKey, token, { ttl: leaseSeconds, name: leaseKey });
		await sleep(leaseSettleMs);
		return (await runtimeCache.get(leaseKey)) === token ? { key, token } : null;
	} catch (error) {
		console.warn("Runtime cache lease failed, refreshing anyway", { key, error });
		return { key, token };
	}
}

/** Deletes the lease only if it's still this instance's, so a late release can't drop another's claim. */
async function releaseLease(lease: Lease | null): Promise<void> {
	if (!lease) {
		return;
	}
	const leaseKey = `lease:${lease.key}`;
	try {
		if ((await runtimeCache.get(leaseKey)) === lease.token) {
			await runtimeCache.delete(leaseKey);
		}
	} catch (error) {
		console.warn("Runtime cache lease release failed", { key: lease.key, error });
	}
}

/** Waits briefly for the instance holding the lease to save newer data, or to back off after an error. */
async function waitForLeaseHolder<T>(key: string, previous: Entry<T>): Promise<Entry<T> | null> {
	const deadline = Date.now() + timeLeft(followerWaitMs);
	while (Date.now() < deadline) {
		await sleep(followerPollMs);
		const latest = await readValue<Entry<T>>(key);
		if (!latest) {
			continue;
		}
		const now = Date.now();
		if (latest.fetchedAt > previous.fetchedAt || (latest.retryAfter !== null && now < latest.retryAfter)) {
			return latest;
		}
	}
	return null;
}

async function writeEntry<T>(key: string, entry: Entry<T>): Promise<void> {
	const ttlSeconds = (entry.freshUntil - Date.now()) / 1000 + keepStaleSeconds;
	await writeValue(key, entry, ttlSeconds);
}

function toCached<T>(entry: Entry<T>, stale: boolean): Cached<T> {
	const refreshAt = stale ? (entry.retryAfter ?? Date.now()) : entry.freshUntil;
	return { value: entry.value, fetchedAt: entry.fetchedAt, refreshAt, stale };
}

async function resolve<T>(key: string, load: () => Promise<T>, freshFor: (value: T) => number): Promise<Cached<T>> {
	const now = Date.now();
	const entry = await readValue<Entry<T>>(key);

	if (entry && now < entry.freshUntil) {
		return toCached(entry, false);
	}

	if (entry?.retryAfter && now < entry.retryAfter) {
		return toCached(entry, true);
	}

	// With data to fall back on, only one instance refreshes; the rest wait for its result.
	let lease: Lease | null = null;
	if (entry) {
		lease = await claimLease(key);
		if (!lease) {
			const latest = await waitForLeaseHolder(key, entry);
			if (latest) {
				return toCached(latest, Date.now() >= latest.freshUntil);
			}
			return toCached({ ...entry, retryAfter: Date.now() + leaseSeconds * 1000 }, true);
		}

		// Another instance may have refreshed or backed off between the first read and the claim.
		const latest = await readValue<Entry<T>>(key);
		const settled = Date.now();
		if (latest && (settled < latest.freshUntil || (latest.retryAfter !== null && settled < latest.retryAfter))) {
			await releaseLease(lease);
			return toCached(latest, settled >= latest.freshUntil);
		}
	}

	try {
		const value = await load();
		const fetchedAt = Date.now();
		const fresh: Entry<T> = {
			value,
			fetchedAt,
			freshUntil: fetchedAt + freshFor(value) * 1000,
			retryAfter: null,
		};
		await writeEntry(key, fresh);
		await releaseLease(lease);
		return toCached(fresh, false);
	} catch (error) {
		if (!entry) {
			throw error;
		}

		console.error("Upstream refresh failed, serving stale data", { key, error });
		const backedOff: Entry<T> = { ...entry, retryAfter: Date.now() + retryAfterErrorSeconds * 1000 };
		await writeEntry(key, backedOff);
		await releaseLease(lease);
		return toCached(backedOff, true);
	}
}

/**
 * Waits for another request's load of `key`, but only as long as this request's deadline allows.
 * Past that, serves the cached copy if there is one, or fails, and leaves the other load running.
 */
async function joinInFlight<T>(key: string, existing: Promise<Cached<T>>): Promise<Cached<T>> {
	const waitMs = timeLeft(Number.POSITIVE_INFINITY);
	if (waitMs === Number.POSITIVE_INFINITY) {
		return existing;
	}

	let timer: ReturnType<typeof setTimeout> | undefined;
	const timedOut = new Promise<null>((done) => {
		timer = setTimeout(() => done(null), waitMs);
	});
	try {
		const result = await Promise.race([existing, timedOut]);
		if (result) {
			return result;
		}
	} finally {
		clearTimeout(timer);
	}

	const entry = await readValue<Entry<T>>(key);
	if (entry) {
		const now = Date.now();
		if (now < entry.freshUntil) {
			return toCached(entry, false);
		}
		return toCached({ ...entry, retryAfter: entry.retryAfter ?? now + leaseSeconds * 1000 }, true);
	}
	throw new Error(`Ran out of time waiting for another request's load of ${key}`);
}

/**
 * Returns cached data while it's fresh. Once it isn't, calls `load` and caches the result
 * for `freshFor(result)` seconds. If `load` fails, serves the last good data and waits a
 * while before trying again, so an outage or a spent quota doesn't turn into a retry storm.
 */
export function cachedLoad<T>(key: string, load: () => Promise<T>, freshFor: (value: T) => number): Promise<Cached<T>> {
	const existing = inFlight.get(key);
	if (existing) {
		return joinInFlight(key, existing as Promise<Cached<T>>);
	}

	const promise = resolve(key, load, freshFor).finally(() => {
		inFlight.delete(key);
	});
	inFlight.set(key, promise as Promise<Cached<unknown>>);
	return promise;
}
