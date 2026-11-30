import type Fixture from "@spurs-new-tab/api-types/fixture";
import type Result from "@spurs-new-tab/api-types/result";
import type Score from "@spurs-new-tab/api-types/score";
import type Status from "@spurs-new-tab/api-types/status";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import type Match from "@t/thirdParty/match";
import { StatusTypeMap } from "@t/thirdParty/status";
import type ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import dayjs from "dayjs";
import abbreviateTeamName from "./abbreviateTeamName";
import shortenTeamName from "./shortenTeamName";

function parseFixture(match: Match): Fixture {
	const date = dayjs(match.fixture.date).format();
	const venue = match.fixture.venue.name;
	const competition = {
		name: match.league.name,
		logo: match.league.logo,
	};
	const home = {
		id: match.teams.home.id,
		name: match.teams.home.name,
		shortName: shortenTeamName(match.teams.home.name),
		abbreviation: abbreviateTeamName(match.teams.home.name),
		logo: match.teams.home.logo,
	};
	const away = {
		id: match.teams.away.id,
		name: match.teams.away.name,
		shortName: shortenTeamName(match.teams.away.name),
		abbreviation: abbreviateTeamName(match.teams.away.name),
		logo: match.teams.away.logo,
	};

	const code = match.fixture.status.short;
	const text = match.fixture.status.long;
	const type = StatusTypeMap[code];
	const status: Status = {
		code,
		text,
		type,
	};

	return {
		date,
		venue,
		home,
		away,
		competition,
		status,
	};
}

function parsePreviousMatch(match: Match): Result | null {
	const {
		goals: { home, away },
	} = match;
	if (home === null || away === null) {
		return null;
	}

	const fixture = parseFixture(match);
	const score: Score = { home, away };

	return {
		...fixture,
		score,
	};
}

export function parsePreviousMatches(data: ThirdPartyResponse<Match>): Result[] {
	const { response } = data;
	return response.map(parsePreviousMatch).filter((result) => result !== null) as Result[];
}

function parseUpcomingMatch(match: Match): Upcoming {
	return parseFixture(match);
}

export function parseUpcomingMatches(data: ThirdPartyResponse<Match>): Upcoming[] {
	const { response } = data;
	return response.map(parseUpcomingMatch);
}
