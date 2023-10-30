import ApiResponse from "@t/response/apiResponse";
import 'server-only';
import { parseForm } from "./parseForm";
import { parsePreviousMatches, parseUpcomingMatches } from "./parseMatches";
import { getRecentFixtures, getTable, getUpcomingFixtures } from "./request";

async function getData(): Promise<ApiResponse> {
	const pastFixturesPromise = getRecentFixtures();
	const upcomingFixturesPromise = getUpcomingFixtures();
	const tablePromise = getTable();

	const [pastFixtures, upcomingFixtures, table] = await Promise.all([pastFixturesPromise, upcomingFixturesPromise, tablePromise]);

	console.log('data', { pastFixtures, upcomingFixtures, table });

	const form = parseForm(pastFixtures);
	const previousMatches = parsePreviousMatches(pastFixtures);
	const upcomingMatches = parseUpcomingMatches(upcomingFixtures)

	return {
		form,
		previousMatches,
		upcomingMatches
	};
}

const api = {
	getData
}

export default api;
