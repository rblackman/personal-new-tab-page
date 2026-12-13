import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { timeLeft, withDeadline } from "./deadline.ts";

describe("timeLeft", () => {
	it("returns the fallback outside a deadline", () => {
		assert.equal(timeLeft(6_000), 6_000);
	});

	it("caps the fallback by the time left", async () => {
		await withDeadline(1_000, async () => {
			const left = timeLeft(6_000);
			assert.ok(left <= 1_000 && left > 900, `left was ${left}`);
		});
	});

	it("keeps a shorter fallback", async () => {
		await withDeadline(5_000, async () => {
			assert.equal(timeLeft(2_000), 2_000);
		});
	});

	it("never goes below zero", async () => {
		await withDeadline(10, async () => {
			assert.equal(timeLeft(6_000, Date.now() + 1_000), 0);
		});
	});
});
