import Fixture from "@t/response/fixture";
import Form from "@t/response/form";
import Logo from "@t/response/logo";
import Result from "@t/response/result";
import Score from "@t/response/score";
import Status from "@t/response/status";
import Upcoming from "@t/response/upcoming";
import Match from "@t/thirdParty/match";
import { StatusTypeMap } from '@t/thirdParty/status';
import ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import dayjs from "dayjs";
import 'server-only';
import teamIsHome from "./teamIsHome";

function parseFixture(match: Match): Fixture {
	const homeTeam = teamIsHome(match);
	const date = dayjs(match.fixture.date).format();
	const venue = match.fixture.venue.name;
	const opponent = homeTeam ? match.teams.away.name : match.teams.home.name;
	const competition = match.league.name;

	const logo: Logo = {
		team: homeTeam ? match.teams.home.logo : match.teams.away.logo,
		opponent: homeTeam ? match.teams.away.logo : match.teams.home.logo,
		competition: match.league.logo
	};

	const code = match.fixture.status.short;
	const text = match.fixture.status.long;
	const type = StatusTypeMap[code];
	const status: Status = {
		code,
		text,
		type
	};

	return {
		homeTeam,
		date,
		venue,
		opponent,
		competition,
		logo,
		status
	};
}

function parsePreviousMatch(match: Match): Result | null {
	const { goals: { home, away } } = match;
	if (home === null || away === null) {
		return null;
	}

	const fixture = parseFixture(match);
	const { homeTeam } = fixture;

	const ourScore = homeTeam ? home : away;
	const opponentScore = homeTeam ? away : home;
	const result = (home === away ? 'D' : ourScore > opponentScore ? 'W' : 'L') as Form;
	const score: Score = {
		score: ourScore,
		opponent: opponentScore,
		result
	}

	return {
		...fixture,
		score
	};
}

export function parsePreviousMatches(data: ThirdPartyResponse<Match>): Result[] {
	const { response } = data;
	return response
		.map(parsePreviousMatch)
		.filter((result) => result !== null) as Result[];
}

function parseUpcomingMatch(match: Match): Upcoming {
	return parseFixture(match);
}

export function parseUpcomingMatches(data: ThirdPartyResponse<Match>): Upcoming[] {
	const { response } = data;
	return response
		.map(parseUpcomingMatch);
}
