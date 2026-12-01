import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";

// Kept apart from the storage calls, with type-only imports, so the tests can run under plain Node.

/** Enough for every result shown, with room to spare. */
const keepCount = 20;
const settledAfterMs = 7 * 24 * 60 * 60 * 1000;

/** Settled match details by id. */
export type SettledDetails = Record<string, MatchDetails>;

/** True once the match is over and its stats have been corrected. */
export function isSettled(details: MatchDetails, now: number): boolean {
	if (details.kind !== "result") {
		return false;
	}
	const refreshAfter = Date.parse(details.refreshAfter);
	return !Number.isNaN(refreshAfter) && refreshAfter - now >= settledAfterMs;
}

/** Adds one match and keeps the newest matches by id, which upstream hands out in order. */
export function withSettled(stored: SettledDetails, details: MatchDetails): SettledDetails {
	const next: SettledDetails = { ...stored, [String(details.id)]: details };
	const kept = Object.keys(next)
		.sort((a, b) => Number(b) - Number(a))
		.slice(0, keepCount);
	return Object.fromEntries(kept.map((id) => [id, next[id] as MatchDetails]));
}
