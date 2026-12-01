import throwError from "@helpers/throwError";
import dayjs from "dayjs";
import "server-only";

export const teamId = parseInt(
	process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError("Missing THIRD_PARTY_API_KEY_TEAM_ID"),
	10,
);
export const leagueId = parseInt(
	process.env.THIRD_PARTY_API_LEAGUE_ID ?? throwError("Missing THIRD_PARTY_API_LEAGUE_ID"),
	10,
);
const endpoint = process.env.THIRD_PARTY_API_ENDPOINT ?? throwError("Missing THIRD_PARTY_API_ENDPOINT");

/** The season a date falls in. Seasons are named for the year they start, in August. */
export default function getSeason(date: Date | null = null): number {
	const dayJsDate = dayjs(date ?? new Date());
	const year = dayJsDate.year();
	const month = dayJsDate.month();

	if (month <= 5) {
		return year - 1;
	}
	return year;
}

/** Every fixture for the team in a season, across all competitions, in one request. */
export function buildSeasonFixturesUrl(season: number): string {
	const url = `${endpoint}/fixtures?team=${teamId}&season=${season}`;
	console.debug("built fixtures url", { url });
	return url;
}

export function buildTableUrl(season: number): string {
	const url = `${endpoint}/standings?season=${season}&league=${leagueId}`;
	console.debug("built table url", { url });
	return url;
}

/** One match with its events, lineups, stats and player ratings. */
export function buildFixtureDetailsUrl(fixtureId: number): string {
	return `${endpoint}/fixtures?id=${fixtureId}`;
}

/** The last meetings between two teams. */
export function buildHeadToHeadUrl(teamA: number, teamB: number, last: number): string {
	return `${endpoint}/fixtures/headtohead?h2h=${teamA}-${teamB}&last=${last}`;
}

/** Players out of, or doubtful for, one match. */
export function buildInjuriesUrl(fixtureId: number): string {
	return `${endpoint}/injuries?fixture=${fixtureId}`;
}
