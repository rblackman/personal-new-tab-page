import { getCache } from "@vercel/functions";
import "server-only";

// Vercel's Runtime Cache is shared by every function instance in a region, so a cold
// start no longer means a fresh upstream request. Outside Vercel it falls back to memory.
const runtimeCache = getCache({ namespace: "spurs-api-v1" });

/** Keep data this long past its freshness, so it can be served when upstream fails. */
const keepStaleSeconds = 7 * 24 * 60 * 60;
/** After a failed refresh, serve stale data this long before trying upstream again. */
const retryAfterErrorSeconds = 15 * 60;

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
		return toCached(fresh, false);
	} catch (error) {
		if (!entry) {
			throw error;
		}

		console.error("Upstream refresh failed, serving stale data", { key, error });
		const backedOff: Entry<T> = { ...entry, retryAfter: now + retryAfterErrorSeconds * 1000 };
		await writeEntry(key, backedOff);
		return toCached(backedOff, true);
	}
}

/**
 * Returns cached data while it's fresh. Once it isn't, calls `load` and caches the result
 * for `freshFor(result)` seconds. If `load` fails, serves the last good data and waits a
 * while before trying again, so an outage or a spent quota doesn't turn into a retry storm.
 */
export function cachedLoad<T>(key: string, load: () => Promise<T>, freshFor: (value: T) => number): Promise<Cached<T>> {
	const existing = inFlight.get(key);
	if (existing) {
		return existing as Promise<Cached<T>>;
	}

	const promise = resolve(key, load, freshFor).finally(() => {
		inFlight.delete(key);
	});
	inFlight.set(key, promise as Promise<Cached<unknown>>);
	return promise;
}
