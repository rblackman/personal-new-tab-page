import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Match from "@t/thirdParty/match";
import type { StatusCode } from "@t/thirdParty/status";
import {
	archivedSeasonSeconds,
	detailsFreshFor,
	fixturesFreshFor,
	headToHeadFreshFor,
	injuriesFreshFor,
	liveSeconds,
	minimumSeconds,
	settledDetailsSeconds,
	settlingSeconds,
	splitFixtures,
	standingsFreshFor,
} from "./schedule.ts";

const hour = 60 * 60;
const now = 1_800_000_000;
const sixHours = 6 * hour;

function match(id: number, kickoff: number, short: StatusCode): Match {
	return { fixture: { id, timestamp: kickoff, status: { short } } } as unknown as Match;
}

describe("splitFixtures", () => {
	const matches = [
		match(1, now - 14 * 24 * hour, "FT"),
		match(2, now - 7 * 24 * hour, "AET"),
		match(3, now - 3 * 24 * hour, "PST"),
		match(4, now - 30 * 24 * hour, "NS"),
		match(5, now + 3 * 24 * hour, "NS"),
		match(6, now + 10 * 24 * hour, "TBD"),
		match(7, now - hour, "2H"),
	];

	it("returns the newest results first", () => {
		const { previous } = splitFixtures(matches, now, 5, 3);
		assert.deepEqual(
			previous.map((m) => m.fixture.id),
			[2, 1],
		);
	});

	it("returns a live match first, then the soonest, and skips stale or postponed ones", () => {
		const { upcoming } = splitFixtures(matches, now, 5, 2);
		assert.deepEqual(
			upcoming.map((m) => m.fixture.id),
			[7, 5],
		);
	});
});

describe("fixturesFreshFor", () => {
	it("refreshes every few minutes during a live match", () => {
		assert.equal(fixturesFreshFor([match(1, now - hour, "1H")], now, sixHours), liveSeconds);
	});

	it("treats a match past kick-off without a live status as live", () => {
		assert.equal(fixturesFreshFor([match(1, now - 600, "NS")], now, sixHours), liveSeconds);
	});

	it("waits until kick-off for the next match", () => {
		assert.equal(fixturesFreshFor([match(1, now + 2 * hour, "NS")], now, sixHours), 2 * hour);
	});

	it("settles for a while after full time", () => {
		assert.equal(fixturesFreshFor([match(1, now - 4 * hour, "FT")], now, sixHours), settlingSeconds);
	});

	it("caps quiet periods at the maximum", () => {
		assert.equal(fixturesFreshFor([match(1, now + 5 * 24 * hour, "NS")], now, sixHours), sixHours);
		assert.equal(fixturesFreshFor([], now, sixHours), sixHours);
	});

	it("never goes below the minimum", () => {
		assert.equal(fixturesFreshFor([match(1, now + 30, "NS")], now, sixHours), minimumSeconds);
	});

	it("keeps a finished season for its own maximum", () => {
		assert.equal(
			fixturesFreshFor([match(1, now - 90 * 24 * hour, "FT")], now, archivedSeasonSeconds),
			archivedSeasonSeconds,
		);
	});
});

describe("standingsFreshFor", () => {
	it("refreshes on the settling interval around a match", () => {
		assert.equal(standingsFreshFor([match(1, now - hour, "2H")], now, sixHours), settlingSeconds);
		assert.equal(standingsFreshFor([match(1, now - 5 * hour, "FT")], now, sixHours), settlingSeconds);
	});

	it("waits until the next kick-off otherwise", () => {
		assert.equal(standingsFreshFor([match(1, now + 3 * hour, "NS")], now, sixHours), 3 * hour);
		assert.equal(standingsFreshFor([match(1, now - 3 * 24 * hour, "FT")], now, sixHours), sixHours);
	});
});

describe("detailsFreshFor", () => {
	it("refreshes every few minutes while the match is on", () => {
		assert.equal(detailsFreshFor(match(1, now - hour, "2H"), now), liveSeconds);
	});

	it("keeps refreshing while stats are corrected after full time", () => {
		assert.equal(detailsFreshFor(match(1, now - 3 * hour, "FT"), now), settlingSeconds);
	});

	it("keeps a settled match for a long time", () => {
		assert.equal(detailsFreshFor(match(1, now - 2 * 24 * hour, "AET"), now), settledDetailsSeconds);
	});
});

describe("headToHeadFreshFor and injuriesFreshFor", () => {
	it("keep past meetings up to a week and team news up to half a day", () => {
		const nextMonth = match(1, now + 30 * 24 * hour, "NS");
		assert.equal(headToHeadFreshFor(nextMonth, now), 7 * 24 * hour);
		assert.equal(injuriesFreshFor(nextMonth, now), 12 * hour);
	});

	it("refresh at kick-off when it's sooner", () => {
		const soon = match(1, now + 2 * hour, "NS");
		assert.equal(headToHeadFreshFor(soon, now), 2 * hour);
		assert.equal(injuriesFreshFor(soon, now), 2 * hour);
	});

	it("never go below the minimum", () => {
		const started = match(1, now - 60, "NS");
		assert.equal(injuriesFreshFor(started, now), minimumSeconds);
	});
});
