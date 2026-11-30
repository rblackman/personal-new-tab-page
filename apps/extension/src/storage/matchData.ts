import { apiResponseSchema } from "@spurs-new-tab/api-types/apiResponse";
import { browser } from "wxt/browser";
import { z } from "zod";

/** The last good response from the API, kept until a newer one arrives. */
export const storedMatchDataSchema = apiResponseSchema.extend({
	/** When the extension saved it (ISO 8601). */
	updated: z.string(),
});
export type StoredMatchData = z.infer<typeof storedMatchDataSchema>;

/** Set when the latest update failed; cleared by the next one that works. */
export const matchDataErrorSchema = z.object({
	message: z.string(),
	/** When the update failed (ISO 8601). */
	at: z.string(),
});
export type MatchDataError = z.infer<typeof matchDataErrorSchema>;

export const matchDataKey = "spursData";
export const matchDataErrorKey = "spursError";

/** Stored data from an older version, or tampered with, reads as missing rather than breaking the page. */
export function parseMatchData(raw: unknown): StoredMatchData | null {
	if (raw === undefined || raw === null) {
		return null;
	}
	const parsed = storedMatchDataSchema.safeParse(raw);
	if (!parsed.success) {
		console.warn("Ignoring stored match data that doesn't match the schema", z.prettifyError(parsed.error));
		return null;
	}
	return parsed.data;
}

export function parseMatchDataError(raw: unknown): MatchDataError | null {
	const parsed = matchDataErrorSchema.safeParse(raw);
	return parsed.success ? parsed.data : null;
}

export async function saveMatchData(data: z.infer<typeof apiResponseSchema>): Promise<void> {
	const stored: StoredMatchData = { ...data, updated: new Date().toISOString() };
	await browser.storage.local.set({ [matchDataKey]: stored });
	await browser.storage.local.remove(matchDataErrorKey);
}

export async function saveMatchDataError(message: string): Promise<void> {
	const error: MatchDataError = { message, at: new Date().toISOString() };
	await browser.storage.local.set({ [matchDataErrorKey]: error });
}
