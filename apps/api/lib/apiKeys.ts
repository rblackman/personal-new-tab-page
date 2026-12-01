import { timingSafeEqual } from "node:crypto";

/**
 * Splits API_KEY into the keys the API accepts. Several comma-separated keys let a new key go out
 * in an extension release while installs that still send the old one keep working.
 */
export function parseApiKeys(value: string): readonly string[] {
	return value
		.split(",")
		.map((key) => key.trim())
		.filter((key) => key.length > 0);
}

/**
 * Compares two keys with timingSafeEqual, so the time taken doesn't depend on how much of a key
 * matched. Keys of different lengths can't match, and only the length can leak, which the API's
 * keys don't keep secret.
 */
function sameKey(sent: Buffer, key: string): boolean {
	const expected = Buffer.from(key);
	if (sent.length !== expected.length) {
		return false;
	}
	return timingSafeEqual(sent, expected);
}

/** True when the key sent matches one of the accepted keys. Checks every key, matched or not. */
export function apiKeyMatches(sent: string | null, accepted: readonly string[]): boolean {
	if (sent === null || sent.length === 0) {
		return false;
	}
	const sentBytes = Buffer.from(sent);
	let matched = false;
	for (const key of accepted) {
		if (sameKey(sentBytes, key)) {
			matched = true;
		}
	}
	return matched;
}
