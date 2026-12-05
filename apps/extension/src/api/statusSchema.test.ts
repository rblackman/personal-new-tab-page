/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { statusSchema } from "@spurs-new-tab/api-types/status";

// The statuses from a live API response during Spurs v Fulham. The page failed to load because the
// live match's text was "First Half" rather than API-Football's documented "First Half, Kick Off".
const live = { code: "1H", text: "First Half", type: "In Play" };
const scheduled = { code: "NS", text: "Not Started", type: "Scheduled" };
const finished = { code: "FT", text: "Match Finished", type: "Finished" };

describe("statusSchema", () => {
	it("accepts a live match whose text isn't one of the documented names", () => {
		assert.deepEqual(statusSchema.parse(live), live);
	});

	it("still accepts the documented names", () => {
		assert.deepEqual(statusSchema.parse(scheduled), scheduled);
		assert.deepEqual(statusSchema.parse(finished), finished);
	});

	it("still rejects a code or type it doesn't know", () => {
		assert.equal(statusSchema.safeParse({ ...live, code: "XX" }).success, false);
		assert.equal(statusSchema.safeParse({ ...live, type: "Live" }).success, false);
	});
});
