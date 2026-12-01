import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import { apiResponseSchema } from "@spurs-new-tab/api-types/apiResponse";
import { z } from "zod";

const url = `${import.meta.env.WXT_API_ORIGIN}/api/fixtures`;
const apiKey =
	"Lantern-Kiln-Headroom-Trading-Dork-Bonfire-Flying-Gout-Activity4-Diabolic-Wanting-Playing-Trombone-Undaunted-Truffle-Uncut-Gloss-Yin-Bazooka-Pushchair";

export type FetchResult = { ok: true; data: ApiResponse } | { ok: false; message: string };

/** Fetches match data and checks its shape, so a bad response never reaches storage. */
export async function fetchMatchData(): Promise<FetchResult> {
	let response: Response;
	try {
		response = await fetch(url, {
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
		return { ok: false, message: "Couldn't reach the match data service." };
	}

	if (!response.ok) {
		console.error("The API returned an error", response.status, response.statusText);
		return { ok: false, message: `The match data service returned ${response.status}.` };
	}

	let json: unknown;
	try {
		json = await response.json();
	} catch (error) {
		console.error("The API returned invalid JSON", error);
		return { ok: false, message: "The match data service returned invalid data." };
	}

	const parsed = apiResponseSchema.safeParse(json);
	if (!parsed.success) {
		console.error("The API response doesn't match the schema", z.prettifyError(parsed.error));
		return { ok: false, message: "The match data service returned data in an unexpected shape." };
	}
	return { ok: true, data: parsed.data };
}
