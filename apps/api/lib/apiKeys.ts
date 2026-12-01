import { createHash, timingSafeEqual } from "node:crypto";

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

function digest(value: string): Buffer {
	return createHash("sha256").update(value).digest();
}

/**
 * True when the key sent matches one of the accepted keys. Compares fixed-length digests with
 * timingSafeEqual, so the time taken doesn't depend on how much of a key matched.
 */
export function apiKeyMatches(sent: string | null, accepted: readonly string[]): boolean {
	if (sent === null || sent.length === 0) {
		return false;
	}
	const sentDigest = digest(sent);
	let matched = false;
	for (const key of accepted) {
		if (timingSafeEqual(sentDigest, digest(key))) {
			matched = true;
		}
	}
	return matched;
}
