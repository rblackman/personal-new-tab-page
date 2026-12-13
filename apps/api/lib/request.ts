import throwError from "@helpers/throwError";
import previous from "@sample/previous.json";
import standings from "@sample/standings.json";
import upcoming from "@sample/upcoming.json";
import type LeagueTableLeague from "@t/thirdParty/leagueTableLeague";
import type Match from "@t/thirdParty/match";
import type { MatchWithDetails, ThirdPartyInjury } from "@t/thirdParty/matchDetails";
import type ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import "server-only";
import { sampleDetails, sampleInjuries } from "@sample/details";
import {
	buildFixtureDetailsUrl,
	buildHeadToHeadUrl,
	buildInjuriesUrl,
	buildSeasonFixturesUrl,
	buildTableUrl,
} from "./buildUrl";
import { timeLeft } from "./deadline";
import { recordUpstreamCall } from "./quota";

const apiKey = process.env.THIRD_PARTY_API_KEY ?? throwError("Missing THIRD_PARTY_API_KEY");
const host = process.env.THIRD_PARTY_API_HOST ?? throwError("Missing THIRD_PARTY_API_HOST");
export const useSample = process.env.USE_SAMPLE_DATA === "true";
/**
 * Kept well under the function's 10 second limit, and cut to the time left in the request's
 * deadline (see deadline.ts). A request still waiting at that limit is killed along with the
 * function, so the stale-data fallback and its backoff never run and the next request tries
 * upstream again.
 */
const timeoutMs = 6_000;
/** Less time than this left isn't worth an upstream call; fail and serve stale data instead. */
const minimumTimeoutMs = 500;

/** The sample files are from early November 2023; pretend it's then when using them. */
export const sampleNow = new Date("2023-11-01T12:00:00Z");
const sampleSeason = 2023;

export class UpstreamError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = "UpstreamError";
		this.status = status;
	}
}

function hasErrors(errors: ThirdPartyResponse<unknown>["errors"]): boolean {
	if (Array.isArray(errors)) {
		return errors.length > 0;
	}
	return Object.keys(errors).length > 0;
}

async function makeRequest<T>(url: string): Promise<ThirdPartyResponse<T>> {
	const timeout = timeLeft(timeoutMs);
	if (timeout < minimumTimeoutMs) {
		throw new UpstreamError("No time left in this request for an upstream call", 504);
	}

	let response: Response;
	try {
		response = await fetch(url, {
			method: "GET",
			headers: {
				"X-RapidAPI-Key": apiKey,
				"X-RapidAPI-Host": host,
				Accept: "application/json",
			},
			// Caching happens in cache.ts, where freshness follows the match schedule.
			cache: "no-store",
			signal: AbortSignal.timeout(timeout),
		});
	} catch (error) {
		await recordUpstreamCall(url, null);
		throw new UpstreamError(`Request failed: ${String(error)}`, 502);
	}

	await recordUpstreamCall(url, response);

	if (!response.ok) {
		throw new UpstreamError(`Upstream returned ${response.status} ${response.statusText}`, response.status);
	}

	let json: ThirdPartyResponse<T>;
	try {
		json = (await response.json()) as ThirdPartyResponse<T>;
	} catch {
		throw new UpstreamError("Upstream returned invalid JSON", 502);
	}

	// API-Football reports plan limits and bad parameters with a 200 and an `errors` field.
	// Caching that as "no fixtures" would hide the problem for hours.
	if (hasErrors(json.errors)) {
		throw new UpstreamError(`Upstream reported errors: ${JSON.stringify(json.errors)}`, 502);
	}

	return json;
}

export async function getSeasonFixtures(season: number): Promise<Match[]> {
	if (useSample) {
		if (season !== sampleSeason) {
			return [];
		}
		const sample = [previous, upcoming] as ThirdPartyResponse<Match>[];
		return sample.flatMap(({ response }) => response);
	}

	const { response } = await makeRequest<Match>(buildSeasonFixturesUrl(season));
	return response;
}

export async function getTable(season: number): Promise<ThirdPartyResponse<LeagueTableLeague>> {
	if (useSample) {
		return standings as ThirdPartyResponse<LeagueTableLeague>;
	}

	return makeRequest<LeagueTableLeague>(buildTableUrl(season));
}

/** One match with everything that happened in it, or null if upstream doesn't know it. */
export async function getFixtureDetails(match: Match): Promise<MatchWithDetails | null> {
	if (useSample) {
		return sampleDetails(match);
	}

	const { response } = await makeRequest<MatchWithDetails>(buildFixtureDetailsUrl(match.fixture.id));
	return response[0] ?? null;
}

export async function getHeadToHead(teamA: number, teamB: number, last: number): Promise<Match[]> {
	if (useSample) {
		return [];
	}

	const { response } = await makeRequest<Match>(buildHeadToHeadUrl(teamA, teamB, last));
	return response;
}

export async function getInjuries(match: Match): Promise<ThirdPartyInjury[]> {
	if (useSample) {
		return sampleInjuries(match);
	}

	const { response } = await makeRequest<ThirdPartyInjury>(buildInjuriesUrl(match.fixture.id));
	return response;
}
