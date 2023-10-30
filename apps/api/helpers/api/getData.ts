import throwError from "@helpers/throwError";
import ApiResponse from "@t/response/apiResponse";
import Fixture from "@t/response/fixture";
import Form from "@t/response/form";
import Logo from "@t/response/logo";
import Result from "@t/response/result";
import Score from "@t/response/score";
import Status from "@t/response/status";
import Upcoming from "@t/response/upcoming";
import Match from "@t/thirdParty/match";
import { StatusTypeMap } from '@t/thirdParty/status';
import ThirdPartyApiResponse from "@t/thirdParty/thirdPartyResponse";
import dayjs from "dayjs";
import { getRecentFixtures, getUpcomingFixtures } from "./request";

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));

function teamIsHome(match: Match): boolean {
	const { teams: { home: { id } } } = match;
	return id === teamId;
}

function parseFormFixture(match: Match): Form {
	const { goals: { home, away } } = match;

	if (home === null || away === null) {
		throwError('Missing goals');
	}

	if (home === away) {
		return 'D';
	}

	const homeTeam = teamIsHome(match);

	if (homeTeam) {
		return (home > away) ? 'W' : 'L';
	} else {
		return (away > home) ? 'W' : 'L';
	}

}

function parseForm(data: ThirdPartyApiResponse): Form[] {
	const { response } = data;

	return response
		.map((match) => ({
			date: dayjs(match.fixture.date),
			form: parseFormFixture(match)
		}))
		.sort((a, b) => a.date.isBefore(b.date) ? 1 : -1)
		.map(({ form }) => form);
}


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

function parsePreviousMatches(data: ThirdPartyApiResponse): Result[] {
	const { response } = data;
	return response
		.map(parsePreviousMatch)
		.filter((result) => result !== null) as Result[];
}

function parseUpcomingMatch(match: Match): Upcoming {
	return parseFixture(match);
}

function parseUpcomingMatches(data: ThirdPartyApiResponse): Upcoming[] {
	const { response } = data;
	return response
		.map(parseUpcomingMatch);
}

export default async function getData(): Promise<ApiResponse> {
	const pastFixturesPromise = getRecentFixtures();
	const upcomingFixturesPromise = getUpcomingFixtures();

	const [pastFixtures, upcomingFixtures] = await Promise.all([pastFixturesPromise, upcomingFixturesPromise]);

	console.log('data', { pastFixtures, upcomingFixtures });

	const form = parseForm(pastFixtures);
	const previousMatches = parsePreviousMatches(pastFixtures);
	const upcomingMatches = parseUpcomingMatches(upcomingFixtures)

	return {
		form,
		previousMatches,
		upcomingMatches
	};
}
