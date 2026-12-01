/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import formatTime from "./formatTime.ts";

function today(hours: number, minutes: number): Date {
	const date = new Date();
	date.setHours(hours, minutes, 0, 0);
	return date;
}

describe("formatTime", () => {
	it("shows the clock time for today, with noon as PM and midnight as AM", () => {
		assert.equal(formatTime(today(0, 5)), "12:05 AM");
		assert.equal(formatTime(today(9, 30)), "9:30 AM");
		assert.equal(formatTime(today(12, 0)), "12:00 PM");
		assert.equal(formatTime(today(12, 45)), "12:45 PM");
		assert.equal(formatTime(today(23, 59)), "11:59 PM");
	});

	it("shows nothing for no date", () => {
		assert.equal(formatTime(undefined), "");
	});
});
