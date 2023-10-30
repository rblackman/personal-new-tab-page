import throwError from "@helpers/throwError";
import ApiResponse from "@t/response/apiResponse";
import Form from "@t/response/form";
import Match from "@t/thirdParty/match";
import ThirdPartyApiResponse from "@t/thirdParty/thirdPartyResponse";
import dayjs from "dayjs";
import { getRecentFixtures, getUpcomingFixtures } from "./request";

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));

function teamIsHome(match: Match): boolean {
	const { teams: { home: { id } } } = match;
	return id === teamId;
}

function parseForm(data: ThirdPartyApiResponse): Form[] {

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

	const { response } = data;

	return response
		.map((match) => ({
			date: dayjs(match.fixture.date),
			form: parseFormFixture(match)
		}))
		.sort((a, b) => a.date.isBefore(b.date) ? 1 : -1)
		.map(({ form }) => form);
}

export default async function getData(): Promise<ApiResponse> {
	const pastFixturesPromise = getRecentFixtures();
	const upcomingFixturesPromise = getUpcomingFixtures();

	const [pastFixtures, _upcomingFixtures] = await Promise.all([pastFixturesPromise, upcomingFixturesPromise]);

	console.log('data', { pastFixtures, _upcomingFixtures });

	const form = parseForm(pastFixtures);

	return {
		form
	};
}
