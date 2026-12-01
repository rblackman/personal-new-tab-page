import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import { matchDetailsSchema } from "@spurs-new-tab/api-types/matchDetails";
import { browser } from "wxt/browser";
import { z } from "zod";
import { type SettledDetails, withSettled } from "./settledDetails";

/**
 * Details of settled matches, kept on this browser profile so opening one again never calls the
 * API. A match counts as settled once the API says its details won't change for at least a week.
 */
export const settledDetailsKey = "settledMatchDetails2";

/**
 * The key before the API decoded escaped names such as "O&apos;Nien". Dropped on the next save, so
 * those matches are fetched again with the names fixed.
 */
const oldSettledDetailsKey = "settledMatchDetails";

const storedSchema = z.record(z.string(), matchDetailsSchema);

/** Stored data from an older version, or tampered with, reads as empty. */
export function parseSettledDetails(raw: unknown): SettledDetails {
	const parsed = storedSchema.safeParse(raw ?? {});
	return parsed.success ? parsed.data : {};
}

export async function loadSettledDetails(id: number): Promise<MatchDetails | null> {
	const raw = await browser.storage.local.get(settledDetailsKey);
	return parseSettledDetails(raw[settledDetailsKey])[String(id)] ?? null;
}

export async function saveSettledDetails(details: MatchDetails): Promise<void> {
	const raw = await browser.storage.local.get(settledDetailsKey);
	const stored = withSettled(parseSettledDetails(raw[settledDetailsKey]), details);
	await browser.storage.local.set({ [settledDetailsKey]: stored });
	await browser.storage.local.remove(oldSettledDetailsKey);
}
