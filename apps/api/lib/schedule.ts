// Decides which fixtures to show and how long upstream data stays fresh. Kept free of
// server-only imports so `node --test` can run it directly.
import type Match from "@t/thirdParty/match";
import { StatusTypeMap } from "../types/thirdParty/status.ts";

const minute = 60;
const hour = 60 * minute;

/** Refresh interval while a match is being played. */
export const liveSeconds = 5 * minute;
/** Refresh interval while results and the table settle after a match. */
export const settlingSeconds = 30 * minute;
/** Never cache for less than this, whatever the schedule says. */
export const minimumSeconds = 5 * minute;
/** Fixtures of a finished season don't change. */
export const archivedSeasonSeconds = 7 * 24 * hour;
/**
 * A settled match's details never change, so they're kept for a year, which is as good as for
 * good. The extension keeps its own copy too, so a cache eviction here costs one call at most.
 */
export const settledDetailsSeconds = 365 * 24 * hour;
/** Past meetings only change when the two teams play, so a week is plenty. */
const headToHeadMaximumSeconds = 7 * 24 * hour;
/** Team news changes through the week before a match. */
const injuriesMaximumSeconds = 12 * hour;
/** Kick-off through full time, including extra time and penalties. */
const matchWindowSeconds = 3 * hour;
/** After the match window, scores and standings can still be corrected. */
const settlingWindowSeconds = 3 * hour;

function kickoff(match: Match): number {
	return match.fixture.timestamp;
}

function statusType(match: Match) {
	return StatusTypeMap[match.fixture.status.short];
}

function clamp(seconds: number, maximumSeconds: number): number {
	return Math.max(minimumSeconds, Math.min(seconds, maximumSeconds));
}

export type SplitFixtures = {
	previous: Match[];
	upcoming: Match[];
};

/**
 * Splits a season's fixtures into the most recent results (newest first) and the next
 * matches (soonest first, including one in progress). `nowSeconds` is a Unix time.
 */
export function splitFixtures(
	matches: Match[],
	nowSeconds: number,
	previousCount: number,
	nextCount: number,
): SplitFixtures {
	const previous = matches
		.filter((match) => statusType(match) === "Finished")
		.sort((a, b) => kickoff(b) - kickoff(a))
		.slice(0, previousCount);

	const upcoming = matches
		.filter((match) => {
			const type = statusType(match);
			if (type === "In Play") {
				return true;
			}
			// A scheduled match long past its kick-off is stale data, not an upcoming match.
			return type === "Scheduled" && kickoff(match) >= nowSeconds - matchWindowSeconds;
		})
		.sort((a, b) => kickoff(a) - kickoff(b))
		.slice(0, nextCount);

	return { previous, upcoming };
}

/** Seconds until the season's fixtures should be fetched again. */
export function fixturesFreshFor(matches: Match[], nowSeconds: number, maximumSeconds: number): number {
	let seconds = maximumSeconds;

	for (const match of matches) {
		const type = statusType(match);
		const sinceKickoff = nowSeconds - kickoff(match);

		if (type === "In Play") {
			return clamp(liveSeconds, maximumSeconds);
		}

		if (type === "Scheduled") {
			if (sinceKickoff >= 0 && sinceKickoff <= matchWindowSeconds) {
				// Kicked off, but the status hasn't caught up yet.
				return clamp(liveSeconds, maximumSeconds);
			}
			if (sinceKickoff < 0) {
				// Refresh at kick-off.
				seconds = Math.min(seconds, -sinceKickoff);
			}
		}

		if (type === "Finished" && sinceKickoff >= 0 && sinceKickoff <= matchWindowSeconds + settlingWindowSeconds) {
			seconds = Math.min(seconds, settlingSeconds);
		}
	}

	return clamp(seconds, maximumSeconds);
}

/** Seconds until the league table should be fetched again. */
export function standingsFreshFor(matches: Match[], nowSeconds: number, maximumSeconds: number): number {
	let seconds = maximumSeconds;

	for (const match of matches) {
		const type = statusType(match);
		const sinceKickoff = nowSeconds - kickoff(match);
		const played = type === "In Play" || type === "Finished" || type === "Scheduled";

		if (played && sinceKickoff >= 0 && sinceKickoff <= matchWindowSeconds + settlingWindowSeconds) {
			return clamp(settlingSeconds, maximumSeconds);
		}

		if (type === "Scheduled" && sinceKickoff < 0) {
			seconds = Math.min(seconds, -sinceKickoff);
		}
	}

	return clamp(seconds, maximumSeconds);
}

/** Seconds until one match's details should be fetched again. */
export function detailsFreshFor(match: Match, nowSeconds: number): number {
	const type = statusType(match);
	const sinceKickoff = nowSeconds - kickoff(match);

	if (type === "In Play" || (type === "Scheduled" && sinceKickoff >= 0)) {
		return liveSeconds;
	}
	if (type === "Finished" && sinceKickoff <= matchWindowSeconds + settlingWindowSeconds) {
		// Stats, ratings and goal credits are still being corrected.
		return settlingSeconds;
	}
	if (type === "Finished") {
		return settledDetailsSeconds;
	}
	return settlingSeconds;
}

/** Seconds until past meetings for an upcoming match should be fetched again. */
export function headToHeadFreshFor(match: Match, nowSeconds: number): number {
	const untilKickoff = kickoff(match) - nowSeconds;
	return Math.max(minimumSeconds, Math.min(untilKickoff, headToHeadMaximumSeconds));
}

/** Seconds until an upcoming match's injury list should be fetched again. */
export function injuriesFreshFor(match: Match, nowSeconds: number): number {
	const untilKickoff = kickoff(match) - nowSeconds;
	return Math.max(minimumSeconds, Math.min(untilKickoff, injuriesMaximumSeconds));
}
