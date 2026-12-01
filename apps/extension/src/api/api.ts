import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import { apiResponseSchema } from "@spurs-new-tab/api-types/apiResponse";
import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import { matchDetailsSchema } from "@spurs-new-tab/api-types/matchDetails";
import { z } from "zod";

const origin = import.meta.env.WXT_API_ORIGIN;
const apiKey =
	"Lantern-Kiln-Headroom-Trading-Dork-Bonfire-Flying-Gout-Activity4-Diabolic-Wanting-Playing-Trombone-Undaunted-Truffle-Uncut-Gloss-Yin-Bazooka-Pushchair";

export type FetchResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** Fetches a path on the API and checks the response's shape, so bad data never reaches the page. */
async function getJson<T>(path: string, schema: z.ZodType<T>, what: string): Promise<FetchResult<T>> {
	let response: Response;
	try {
		response = await fetch(`${origin}${path}`, {
			headers: {
				"X-ApiKey": apiKey,
				Accept: "application/json",
			},
			method: "GET",
			cache: "no-cache",
			signal: AbortSignal.timeout(15_000),
		});
	} catch (error) {
		console.error("Couldn't reach the API", error);
		return { ok: false, message: `Couldn't reach the ${what} service.` };
	}

	if (!response.ok) {
		console.error("The API returned an error", response.status, response.statusText);
		return { ok: false, message: `The ${what} service returned ${response.status}.` };
	}

	let json: unknown;
	try {
		json = await response.json();
	} catch (error) {
		console.error("The API returned invalid JSON", error);
		return { ok: false, message: `The ${what} service returned invalid data.` };
	}

	const parsed = schema.safeParse(json);
	if (!parsed.success) {
		console.error("The API response doesn't match the schema", z.prettifyError(parsed.error));
		return { ok: false, message: `The ${what} service returned data in an unexpected shape.` };
	}
	return { ok: true, data: parsed.data };
}

/** Fetches the table, results and fixtures. */
export function fetchMatchData(): Promise<FetchResult<ApiResponse>> {
	return getJson("/api/fixtures", apiResponseSchema, "match data");
}

/** Fetches one match's details: what happened in it, or a preview if it's still to come. */
export function fetchMatchDetails(id: number): Promise<FetchResult<MatchDetails>> {
	return getJson(`/api/match/${id}`, matchDetailsSchema, "match details");
}
