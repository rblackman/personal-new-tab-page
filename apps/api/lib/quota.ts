import "server-only";
import { readValue, writeValue } from "./cache";

const key = "quota";
const lowQuotaWarning = 20;

export type Quota = {
	/** Requests left today, as upstream last reported it. */
	remaining: number;
	limit: number | null;
	/** When upstream reported it. */
	at: string;
};

function parseHeader(headers: Headers, name: string): number | null {
	const value = headers.get(name);
	if (value === null) {
		return null;
	}
	const parsed = parseInt(value, 10);
	return Number.isNaN(parsed) ? null : parsed;
}

/** Saves the daily quota headers from an upstream response, if it sent them. */
export async function recordQuota(headers: Headers): Promise<void> {
	const remaining = parseHeader(headers, "x-ratelimit-requests-remaining");
	if (remaining === null) {
		return;
	}

	const quota: Quota = {
		remaining,
		limit: parseHeader(headers, "x-ratelimit-requests-limit"),
		at: new Date().toISOString(),
	};

	if (remaining <= lowQuotaWarning) {
		console.warn("Upstream quota is running low", quota);
	}

	await writeValue(key, quota, 2 * 24 * 60 * 60);
}

export function readQuota(): Promise<Quota | null> {
	return readValue<Quota>(key);
}
