import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import type Match from "@t/thirdParty/match";
import type { MatchWithDetails } from "@t/thirdParty/matchDetails";
import { StatusTypeMap } from "@t/thirdParty/status";
import dayjs from "dayjs";
import "server-only";
import { loadFixtures, scheduleNow } from "./api";
import getSeason from "./buildUrl";
import { type Cached, cachedLoad } from "./cache";
import { requestBudgetMs, withDeadline } from "./deadline";
import { parseEvents, parseInjuries, parseLineups, parseStats, sidesOf } from "./parseDetails";
import { parsePreviousMatches } from "./parseMatches";
import { getFixtureDetails, getHeadToHead, getInjuries } from "./request";
import { detailsFreshFor, headToHeadFreshFor, injuriesFreshFor } from "./schedule";

/** How many past meetings a preview shows. */
const headToHeadCount = 5;

/**
 * Finds a match among the team's own fixtures, this season or last. Only those can be asked
 * about, so a made-up id can't spend upstream quota.
 */
async function findMatch(id: number): Promise<Match | null> {
	const season = getSeason(new Date(scheduleNow() * 1000));
	const current = await loadFixtures(season, false);
	const match = current.value.find(({ fixture }) => fixture.id === id);
	if (match) {
		return match;
	}

	const last = await loadFixtures(season - 1, true);
	return last.value.find(({ fixture }) => fixture.id === id) ?? null;
}

function freshness(...parts: Cached<unknown>[]) {
	return {
		timestamp: dayjs(Math.min(...parts.map(({ fetchedAt }) => fetchedAt))).format(),
		refreshAfter: dayjs(Math.min(...parts.map(({ refreshAt }) => refreshAt))).format(),
	};
}

async function resultDetails(match: Match): Promise<MatchDetails> {
	const id = match.fixture.id;
	const details = await cachedLoad<MatchWithDetails | null>(
		`details:${id}`,
		() => getFixtureDetails(match),
		(loaded) => detailsFreshFor(loaded ?? match, scheduleNow()),
	);
	// Upstream not knowing the match leaves just the score and teams to show.
	const full: MatchWithDetails = details.value ?? match;
	const sides = sidesOf(full);

	return {
		kind: "result",
		id,
		referee: full.fixture.referee,
		events: parseEvents(full.events ?? [], full.lineups ?? [], sides),
		stats: parseStats(full.statistics, sides),
		lineups: parseLineups(full, sides),
		...freshness(details),
	};
}

async function previewDetails(match: Match): Promise<MatchDetails> {
	const id = match.fixture.id;
	const { home, away } = match.teams;
	// The lower id first, so both orders share one cache entry.
	const [first, second] = home.id < away.id ? [home.id, away.id] : [away.id, home.id];
	const now = scheduleNow();

	const [headToHead, injuries] = await Promise.all([
		cachedLoad(
			`h2h:${first}-${second}`,
			() => getHeadToHead(first, second, headToHeadCount),
			() => headToHeadFreshFor(match, now),
		),
		cachedLoad(
			`injuries:${id}`,
			() => getInjuries(match),
			() => injuriesFreshFor(match, now),
		),
	]);

	const meetings = [...headToHead.value]
		.filter(({ fixture }) => StatusTypeMap[fixture.status.short] === "Finished")
		.sort((a, b) => b.fixture.timestamp - a.fixture.timestamp)
		.slice(0, headToHeadCount);

	return {
		kind: "preview",
		id,
		referee: match.fixture.referee,
		headToHead: parsePreviousMatches(meetings),
		injuries: parseInjuries(injuries.value, sidesOf(match)),
		...freshness(headToHead, injuries),
	};
}

/**
 * The details for one of the team's matches: what happened, once it has kicked off, or a preview
 * before then. Null when the id isn't one of the team's matches.
 */
export function getMatchDetails(id: number): Promise<MatchDetails | null> {
	return withDeadline(requestBudgetMs, () => buildMatchDetails(id));
}

async function buildMatchDetails(id: number): Promise<MatchDetails | null> {
	const match = await findMatch(id);
	if (!match) {
		return null;
	}

	const type = StatusTypeMap[match.fixture.status.short];
	if (type === "Finished" || type === "In Play") {
		return resultDetails(match);
	}
	return previewDetails(match);
}
