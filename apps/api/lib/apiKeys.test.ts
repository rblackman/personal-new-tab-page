import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { apiKeyMatches, parseApiKeys } from "./apiKeys.ts";

describe("parseApiKeys", () => {
	it("reads one key", () => {
		assert.deepEqual(parseApiKeys("new-key"), ["new-key"]);
	});

	it("reads several keys and drops spaces and empty entries", () => {
		assert.deepEqual(parseApiKeys(" new-key , old-key,,"), ["new-key", "old-key"]);
	});

	it("reads nothing from an empty value", () => {
		assert.deepEqual(parseApiKeys(""), []);
	});
});

describe("apiKeyMatches", () => {
	const accepted = ["new-key", "old-key"];

	it("accepts each key in the list", () => {
		assert.equal(apiKeyMatches("new-key", accepted), true);
		assert.equal(apiKeyMatches("old-key", accepted), true);
	});

	it("refuses a wrong, partial, missing or empty key", () => {
		assert.equal(apiKeyMatches("other-key", accepted), false);
		assert.equal(apiKeyMatches("new-ke", accepted), false);
		assert.equal(apiKeyMatches(null, accepted), false);
		assert.equal(apiKeyMatches("", accepted), false);
		assert.equal(apiKeyMatches("new-key-and-more", accepted), false);
	});

	it("refuses everything when no key is configured", () => {
		assert.equal(apiKeyMatches("new-key", []), false);
	});
});
