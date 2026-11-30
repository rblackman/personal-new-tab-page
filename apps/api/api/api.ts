import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import dayjs from "dayjs";
import "server-only";
import { parseForm } from "./parseForm";
import { parsePreviousMatches, parseUpcomingMatches } from "./parseMatches";
import parseTable from "./parseTable";
import { getRecentFixtures, getTable, getUpcomingFixtures } from "./request";

async function getData(): Promise<ApiResponse> {
	const pastFixturesPromise = getRecentFixtures();
	const upcomingFixturesPromise = getUpcomingFixtures();
	const tablePromise = getTable();

	const [pastFixturesResponse, upcomingFixturesResponse, tableResponse] = await Promise.all([
		pastFixturesPromise,
		upcomingFixturesPromise,
		tablePromise,
	]);

	const form = parseForm(pastFixturesResponse);
	const previousMatches = parsePreviousMatches(pastFixturesResponse);
	const upcomingMatches = parseUpcomingMatches(upcomingFixturesResponse);
	const table = parseTable(tableResponse);

	return {
		form,
		previousMatches,
		upcomingMatches,
		table,
		timestamp: dayjs().format(),
	};
}

const api = {
	getData,
};

export default api;
