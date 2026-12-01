import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import { loadSettledDetails, saveSettledDetails } from "../storage/matchDetails";
import { isSettled } from "../storage/settledDetails";
import { fetchMatchDetails } from "./api";

type Entry = {
	promise: Promise<MatchDetails>;
	/** When to ask the API again (ms since epoch). */
	expiresAt: number;
};

/** Never ask the API about one match more often than this, whatever it says. */
const minimumMs = 60_000;

// One request per match while this page is open, shared by every component that asks.
const entries = new Map<number, Entry>();

async function load(id: number): Promise<MatchDetails> {
	const settled = await loadSettledDetails(id);
	if (settled) {
		return settled;
	}

	const result = await fetchMatchDetails(id);
	if (!result.ok) {
		throw new Error(result.message);
	}
	if (isSettled(result.data, Date.now())) {
		await saveSettledDetails(result.data).catch((error: unknown) => {
			console.warn("Couldn't save settled match details", error);
		});
	}
	return result.data;
}

/**
 * The details of one match, as a promise React's `use` can wait on. The same promise comes back
 * until the API says newer data may be ready, so a dialog opened twice asks once.
 */
export function matchDetails(id: number): Promise<MatchDetails> {
	const existing = entries.get(id);
	if (existing && Date.now() < existing.expiresAt) {
		return existing.promise;
	}

	const entry: Entry = { promise: load(id), expiresAt: Number.POSITIVE_INFINITY };
	entries.set(id, entry);
	entry.promise.then(
		(details) => {
			const refreshAfter = Date.parse(details.refreshAfter);
			entry.expiresAt = Math.max(Date.now() + minimumMs, Number.isNaN(refreshAfter) ? 0 : refreshAfter);
		},
		() => {
			// A failure isn't kept, so "Try again" asks again.
			entries.delete(id);
		},
	);
	return entry.promise;
}

/** Forgets a failed or stale request, so the next call asks the API again. */
export function forgetMatchDetails(id: number): void {
	entries.delete(id);
}
