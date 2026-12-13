import throwError from "@helpers/throwError";
import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import type Match from "@t/thirdParty/match";
import dayjs from "dayjs";
import "server-only";
import getSeason, { leagueId, teamId } from "./buildUrl";
import { type Cached, cachedLoad } from "./cache";
import { requestBudgetMs, withDeadline } from "./deadline";
import { parseForm } from "./parseForm";
import { parsePreviousMatches, parseUpcomingMatches } from "./parseMatches";
import parseTable from "./parseTable";
import { getSeasonFixtures, getTable, sampleNow, useSample } from "./request";
import { archivedSeasonSeconds, fixturesFreshFor, splitFixtures, standingsFreshFor } from "./schedule";

const nextCount = parseInt(process.env.NEXT_COUNT ?? throwError("Missing NEXT_COUNT"), 10);
const previousCount = parseInt(process.env.PREVIOUS_COUNT ?? throwError("Missing PREVIOUS_COUNT"), 10);
/** The longest data stays cached when no match is close (seconds). */
const maximumFreshSeconds = parseInt(process.env.REVALIDATE ?? "21600", 10);

/** Unix time used to judge the match schedule. Sample data is frozen in November 2023. */
export function scheduleNow(): number {
	const now = useSample ? sampleNow : new Date();
	return Math.floor(now.getTime() / 1000);
}

export function loadFixtures(season: number, archived: boolean): Promise<Cached<Match[]>> {
	return cachedLoad(
		`fixtures:${teamId}:${season}`,
		() => getSeasonFixtures(season),
		(matches) => (archived ? archivedSeasonSeconds : fixturesFreshFor(matches, scheduleNow(), maximumFreshSeconds)),
	);
}

function loadTable(season: number, matches: Match[]) {
	return cachedLoad(
		`standings:${leagueId}:${season}`,
		() => getTable(season),
		() => standingsFreshFor(matches, scheduleNow(), maximumFreshSeconds),
	);
}

/** Early in a season there are fewer results than we show, so top up from last season. */
async function previousWithTopUp(season: number, matches: Match[], nowSeconds: number): Promise<Match[]> {
	const { previous } = splitFixtures(matches, nowSeconds, previousCount, nextCount);
	if (previous.length >= previousCount) {
		return previous;
	}

	try {
		const lastSeason = await loadFixtures(season - 1, true);
		return splitFixtures([...matches, ...lastSeason.value], nowSeconds, previousCount, nextCount).previous;
	} catch (error) {
		console.error("Couldn't load last season's results", { error });
		return previous;
	}
}

function getData(): Promise<ApiResponse> {
	return withDeadline(requestBudgetMs, buildData);
}

async function buildData(): Promise<ApiResponse> {
	const nowSeconds = scheduleNow();
	const season = getSeason(new Date(nowSeconds * 1000));

	const fixtures = await loadFixtures(season, false);
	const table = await loadTable(season, fixtures.value);

	const { upcoming } = splitFixtures(fixtures.value, nowSeconds, previousCount, nextCount);
	const previous = await previousWithTopUp(season, fixtures.value, nowSeconds);

	return {
		form: parseForm(previous),
		previousMatches: parsePreviousMatches(previous),
		upcomingMatches: parseUpcomingMatches(upcoming),
		table: parseTable(table.value),
		// When the oldest part of this data came from upstream.
		timestamp: dayjs(Math.min(fixtures.fetchedAt, table.fetchedAt)).format(),
		refreshAfter: dayjs(Math.min(fixtures.refreshAt, table.refreshAt)).format(),
	};
}

const api = {
	getData,
};

export default api;
