import throwError from "@helpers/throwError";
import previous from "@sample/previous.json";
import standings from "@sample/standings.json";
import upcoming from "@sample/upcoming.json";
import type LeagueTableLeague from "@t/thirdParty/leagueTableLeague";
import type Match from "@t/thirdParty/match";
import type RequestError from "@t/thirdParty/requestError";
import type ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import "server-only";
import { buildFixturesUrl, buildTableUrl } from "./buildUrl";

const apiKey = process.env.THIRD_PARTY_API_KEY ?? throwError("Missing THIRD_PARTY_API_KEY");
const host = process.env.THIRD_PARTY_API_HOST ?? throwError("Missing THIRD_PARTY_API_HOST");
const revalidate = parseInt(process.env.REVALIDATE ?? "3600", 10);
const useSample = process.env.USE_SAMPLE_DATA === "true";

function isRequestError<T>(value: T | RequestError): value is RequestError {
	return (value as RequestError).code !== undefined && (value as RequestError).message !== undefined;
}

async function makeRequest<T>(url: string): Promise<ThirdPartyResponse<T> | RequestError> {
	const options = {
		method: "GET",
		headers: {
			"X-RapidAPI-Key": apiKey,
			"X-RapidAPI-Host": host,
			Accept: "application/json",
		},
		next: {
			revalidate,
		},
	};

	// make http request
	let response: Response | null = null;
	try {
		response = await fetch(url, options);
	} catch (exception) {
		console.error("Error fetching data", { exception });
		return {
			code: 500,
			message: `Error fetching data at: ${url}`,
		};
	}

	// validate http response
	if (!response.ok) {
		console.error("Error fetching data", { response });
		return {
			code: response.status,
			message: `Error fetching data at: ${url}\nMessage: ${response.statusText}`,
		};
	}

	// parse response and deserialize json
	let json: ThirdPartyResponse<T> | null | undefined = null;
	try {
		json = (await response.json()) as ThirdPartyResponse<T>;
	} catch (exception) {
		console.log("Failed to deserialize JSON", { exception });
		return {
			code: 500,
			message: `Exception when deserializing JSON at: ${url}`,
		};
	}

	if (json === null || json === undefined) {
		return {
			code: 500,
			message: `Failed to deserialize JSON at: ${url}`,
		};
	}

	return json;
}

export async function getUpcomingFixtures(): Promise<ThirdPartyResponse<Match>> {
	if (useSample) {
		return upcoming as ThirdPartyResponse<Match>;
	}

	const url = buildFixturesUrl("next");
	const result = await makeRequest<Match>(url);

	if (isRequestError(result)) {
		throwError(result.message);
	}

	return result;
}

export async function getRecentFixtures(): Promise<ThirdPartyResponse<Match>> {
	if (useSample) {
		return previous as ThirdPartyResponse<Match>;
	}

	const url = buildFixturesUrl("last");
	const result = await makeRequest<Match>(url);

	if (isRequestError(result)) {
		throwError(result.message);
	}

	return result;
}

export async function getTable(): Promise<ThirdPartyResponse<LeagueTableLeague>> {
	if (useSample) {
		return standings;
	}

	const url = buildTableUrl();
	const result = await makeRequest<LeagueTableLeague>(url);

	if (isRequestError(result)) {
		throwError(result.message);
	}

	return result;
}
