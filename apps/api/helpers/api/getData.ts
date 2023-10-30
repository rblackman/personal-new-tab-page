import throwError from "@helpers/throwError";
import ApiResponse from "@t/response/apiResponse";
import Form from "@t/response/form";
import Result from "@t/response/result";
import Upcoming from "@t/response/upcoming";
import Match from "@t/thirdParty/match";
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

	const isHome = teamIsHome(match);

	if (isHome) {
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

function parsePreviousMatch(match: Match): Result | null {
	const { goals: { home, away } } = match;
	if (home === null || away === null) {
		return null;
	}

	const wasHome = teamIsHome(match);

	const score = wasHome ? home : away;
	const opponentScore = wasHome ? away : home;
	const result = (home === away ? 'D' : score > opponentScore ? 'W' : 'L') as Form;
	const opponent = wasHome ? match.teams.away.name : match.teams.home.name;
	const venue = match.fixture.venue.name;
	const competition = match.league.name;
	const date = dayjs(match.fixture.date).format();
	const logo = wasHome ? match.teams.home.logo : match.teams.away.logo;
	const opponentLogo = wasHome ? match.teams.away.logo : match.teams.home.logo;
	const competitionLogo = match.league.logo;
	const status = match.fixture.status.short;

	return {
		wasHome,
		score,
		opponentScore,
		result,
		opponent,
		venue,
		competition,
		date,
		logo,
		opponentLogo,
		competitionLogo,
		status
	};
}

function parsePreviousMatches(data: ThirdPartyApiResponse): Result[] {
	const { response } = data;
	return response
		.map(parsePreviousMatch)
		.filter((result) => result !== null) as Result[];
}

function parseUpcomingMatch(match: Match): Upcoming {
	const isHome = teamIsHome(match);
	const date = dayjs(match.fixture.date).format();
	const venue = match.fixture.venue.name;
	const opponent = isHome ? match.teams.away.name : match.teams.home.name;
	const competition = match.league.name;
	const logo = isHome ? match.teams.home.logo : match.teams.away.logo;
	const opponentLogo = isHome ? match.teams.away.logo : match.teams.home.logo;
	const competitionLogo = match.league.logo;
	const status = match.fixture.status.short;

	return {
		isHome,
		date,
		venue,
		opponent,
		competition,
		logo,
		opponentLogo,
		competitionLogo,
		status
	};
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
