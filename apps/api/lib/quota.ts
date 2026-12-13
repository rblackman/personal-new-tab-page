import { waitUntil } from "@vercel/functions";
import "server-only";
import { readValue, writeValue } from "./cache";
import { appendCall, type CallSummary, summarizeCalls, type UpstreamCall } from "./callLog";

const key = "quota";
const callsKey = "upstream-calls";
const lowQuotaWarning = 20;
const keepSeconds = 2 * 24 * 60 * 60;

export type Quota = {
	/** Requests left today, as upstream last reported it. */
	remaining: number;
	limit: number | null;
	/** When upstream reported it. */
	at: string;
};

function parseHeader(headers: Headers, name: string): number | null {
	const value = headers.get(name);
	if (value === null) {
		return null;
	}
	const parsed = parseInt(value, 10);
	return Number.isNaN(parsed) ? null : parsed;
}

/** The path and query of an upstream URL. The key travels in a header, so this holds no secret. */
function endpointOf(url: string): string {
	try {
		const { pathname, search } = new URL(url);
		return `${pathname}${search}`;
	} catch {
		return "unknown";
	}
}

/** The daily quota headers from an upstream response, if it sent them. */
function quotaOf(headers: Headers): Quota | null {
	const remaining = parseHeader(headers, "x-ratelimit-requests-remaining");
	if (remaining === null) {
		return null;
	}
	return {
		remaining,
		limit: parseHeader(headers, "x-ratelimit-requests-limit"),
		at: new Date().toISOString(),
	};
}

async function persist(quota: Quota | null, call: UpstreamCall): Promise<void> {
	if (quota) {
		await writeValue(key, quota, keepSeconds);
	}
	const log = (await readValue<UpstreamCall[]>(callsKey)) ?? [];
	await writeValue(callsKey, appendCall(Array.isArray(log) ? log : [], call), keepSeconds);
}

/**
 * Records one upstream request: a log line now, then the quota it reported and an entry in the call
 * log that /api/health summarizes. Pass no response when the request failed before one arrived.
 *
 * Saving runs after the response with `waitUntil`, so a slow cache can't delay reading the body or
 * the stale-data fallback. The call log is read, changed and written back, so two instances
 * recording at the same moment can drop one entry. It's for spotting where the quota goes, not for
 * billing; the log line is the full record.
 */
export function recordUpstreamCall(url: string, response: Response | null): void {
	const quota = response ? quotaOf(response.headers) : null;
	const call: UpstreamCall = {
		at: new Date().toISOString(),
		endpoint: endpointOf(url),
		status: response?.status ?? 0,
		remaining: quota?.remaining ?? null,
	};
	console.info("Upstream call", call);
	if (quota && quota.remaining <= lowQuotaWarning) {
		console.warn("Upstream quota is running low", quota);
	}

	waitUntil(
		persist(quota, call).catch((error: unknown) => {
			console.warn("Couldn't save the upstream call", { error });
		}),
	);
}

export function readQuota(): Promise<Quota | null> {
	return readValue<Quota>(key);
}

/** The last day's upstream calls that this API recorded. */
export async function readCalls(): Promise<CallSummary> {
	const log = (await readValue<UpstreamCall[]>(callsKey)) ?? [];
	return summarizeCalls(Array.isArray(log) ? log : [], Date.now());
}
