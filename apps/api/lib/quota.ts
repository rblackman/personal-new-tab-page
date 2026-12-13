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

/** Saves the daily quota headers from an upstream response, if it sent them. */
async function recordQuota(headers: Headers): Promise<number | null> {
	const remaining = parseHeader(headers, "x-ratelimit-requests-remaining");
	if (remaining === null) {
		return null;
	}

	const quota: Quota = {
		remaining,
		limit: parseHeader(headers, "x-ratelimit-requests-limit"),
		at: new Date().toISOString(),
	};

	if (remaining <= lowQuotaWarning) {
		console.warn("Upstream quota is running low", quota);
	}

	await writeValue(key, quota, keepSeconds);
	return remaining;
}

/**
 * Records one upstream request: the quota it reported, a log line, and an entry in the call log
 * that /api/health summarizes. Pass no response when the request failed before one arrived.
 *
 * The call log is read, changed and written back, so two instances recording at the same moment
 * can drop one entry. It's for spotting where the quota goes, not for billing.
 */
export async function recordUpstreamCall(url: string, response: Response | null): Promise<void> {
	const remaining = response ? await recordQuota(response.headers) : null;
	const call: UpstreamCall = {
		at: new Date().toISOString(),
		endpoint: endpointOf(url),
		status: response?.status ?? 0,
		remaining,
	};
	console.info("Upstream call", call);

	const log = (await readValue<UpstreamCall[]>(callsKey)) ?? [];
	await writeValue(callsKey, appendCall(Array.isArray(log) ? log : [], call), keepSeconds);
}

export function readQuota(): Promise<Quota | null> {
	return readValue<Quota>(key);
}

/** The last day's upstream calls that this API recorded. */
export async function readCalls(): Promise<CallSummary> {
	const log = (await readValue<UpstreamCall[]>(callsKey)) ?? [];
	return summarizeCalls(Array.isArray(log) ? log : [], Date.now());
}
