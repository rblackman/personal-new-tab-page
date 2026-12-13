// Keeps a short record of upstream calls, so /api/health can show what spent the daily quota after
// the platform's own logs have expired. Kept free of server-only imports so `node --test` can run it.

/** One request this API made to API-Football. */
export type UpstreamCall = {
	/** When the response arrived (ISO 8601). */
	at: string;
	/** The upstream path and query, such as `/v3/fixtures?team=47&season=2026`. */
	endpoint: string;
	/** HTTP status, or 0 when no response came back. */
	status: number;
	/** Requests left in upstream's quota window, as that response reported it. */
	remaining: number | null;
};

export type CallSummary = {
	/** Calls in the last 24 hours that this API knows about. */
	last24Hours: number;
	/** The same calls by upstream path, without the query. */
	byPath: Record<string, number>;
	/** The newest calls first. */
	recent: UpstreamCall[];
};

/** How many calls are kept: a little more than a day's quota. */
export const callLogLength = 120;
const dayMs = 24 * 60 * 60 * 1000;

/** Adds a call to the log, newest first, and drops the oldest past `callLogLength`. */
export function appendCall(log: UpstreamCall[], call: UpstreamCall): UpstreamCall[] {
	return [call, ...log].slice(0, callLogLength);
}

/** The path of an upstream URL with the query left off, for counting by endpoint. */
export function pathOf(endpoint: string): string {
	const queryStart = endpoint.indexOf("?");
	return queryStart === -1 ? endpoint : endpoint.slice(0, queryStart);
}

/** Counts the last day's calls. `nowMs` is a Unix time in milliseconds. */
export function summarizeCalls(log: UpstreamCall[], nowMs: number, recentCount = 20): CallSummary {
	const lastDay = log.filter(({ at }) => {
		const time = Date.parse(at);
		return !Number.isNaN(time) && nowMs - time <= dayMs;
	});

	const byPath: Record<string, number> = {};
	for (const call of lastDay) {
		const path = pathOf(call.endpoint);
		byPath[path] = (byPath[path] ?? 0) + 1;
	}

	return { last24Hours: lastDay.length, byPath, recent: log.slice(0, recentCount) };
}
