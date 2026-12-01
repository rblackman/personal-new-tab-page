/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import { isSettled, withSettled } from "./settledDetails.ts";

const day = 24 * 60 * 60 * 1000;
const now = Date.parse("2026-12-01T12:00:00Z");

function result(id: number, refreshInMs: number): MatchDetails {
	return {
		kind: "result",
		id,
		referee: null,
		events: [],
		stats: [],
		lineups: { home: null, away: null },
		timestamp: new Date(now).toISOString(),
		refreshAfter: new Date(now + refreshInMs).toISOString(),
	};
}

describe("isSettled", () => {
	it("keeps a result the API won't refresh for a week or more", () => {
		assert.equal(isSettled(result(1, 365 * day), now), true);
		assert.equal(isSettled(result(1, 7 * day), now), true);
	});

	it("doesn't keep a result that may still be corrected", () => {
		assert.equal(isSettled(result(1, 30 * 60 * 1000), now), false);
	});

	it("never keeps a preview, which changes until kickoff", () => {
		const preview: MatchDetails = {
			kind: "preview",
			id: 2,
			referee: null,
			headToHead: [],
			injuries: [],
			timestamp: new Date(now).toISOString(),
			refreshAfter: new Date(now + 365 * day).toISOString(),
		};
		assert.equal(isSettled(preview, now), false);
	});
});

describe("withSettled", () => {
	it("adds a match by id", () => {
		const stored = withSettled({}, result(5, 365 * day));
		assert.deepEqual(Object.keys(stored), ["5"]);
	});

	it("keeps only the 20 newest matches", () => {
		let stored = {};
		for (let id = 1; id <= 25; id++) {
			stored = withSettled(stored, result(id, 365 * day));
		}
		const ids = Object.keys(stored).map(Number);
		assert.equal(ids.length, 20);
		assert.equal(Math.min(...ids), 6);
		assert.equal(Math.max(...ids), 25);
	});
});
