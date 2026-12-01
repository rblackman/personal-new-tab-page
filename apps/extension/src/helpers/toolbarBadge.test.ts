/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type Fixture from "@spurs-new-tab/api-types/fixture";
import type { StatusCode } from "@spurs-new-tab/api-types/status";
import { badgeText, kickoffBadge, nextKickoff } from "./toolbarBadge.ts";

// Local times, so the tests read the same in any time zone. Friday December 4, 2026, 9 AM.
const now = new Date(2026, 11, 4, 9, 0);

function team(shortName: string) {
	return { id: 1, name: shortName, shortName, abbreviation: shortName.slice(0, 3).toUpperCase(), logo: "" };
}

function fixture(date: Date, away: string, code: StatusCode = "NS"): Fixture {
	return {
		date: date.toISOString(),
		home: team("Spurs"),
		away: team(away),
		venue: "Tottenham Hotspur Stadium",
		competition: { name: "Premier League", logo: "" },
		status: { code, text: "Not Started", type: "Scheduled" } as Fixture["status"],
	};
}

describe("nextKickoff", () => {
	it("skips matches that have kicked off, finished or been called off", () => {
		const fixtures = [
			fixture(new Date(2026, 11, 4, 8, 0), "Started", "1H"),
			fixture(new Date(2026, 11, 4, 8, 30), "Earlier"),
			fixture(new Date(2026, 11, 9, 20, 0), "Later"),
			fixture(new Date(2026, 11, 5, 15, 0), "Postponed", "PST"),
			fixture(new Date(2026, 11, 6, 14, 0), "Next"),
		];
		assert.equal(nextKickoff(fixtures, now)?.away.shortName, "Next");
	});

	it("is undefined with nothing coming up", () => {
		assert.equal(nextKickoff([], now), undefined);
	});
});

describe("badgeText", () => {
	it("shows the time today", () => {
		assert.equal(badgeText(new Date(2026, 11, 4, 15, 0), now, true), "3PM");
		assert.equal(badgeText(new Date(2026, 11, 4, 12, 0), now, true), "12PM");
		assert.equal(badgeText(new Date(2026, 11, 4, 19, 45), now, true), "7:45");
		assert.equal(badgeText(new Date(2026, 11, 4, 15, 0), now, false), "TBD");
	});

	it("shows the weekday within six days", () => {
		assert.equal(badgeText(new Date(2026, 11, 5, 0, 30), now, true), "Sat");
		assert.equal(badgeText(new Date(2026, 11, 10, 20, 0), now, true), "Thu");
	});

	it("shows the month and day further out", () => {
		assert.equal(badgeText(new Date(2026, 11, 11, 20, 0), now, true), "12/11");
		assert.equal(badgeText(new Date(2027, 0, 2, 12, 30), now, true), "1/2");
	});
});

describe("kickoffBadge", () => {
	it("names the teams, competition and kickoff in the title", () => {
		const badge = kickoffBadge([fixture(new Date(2026, 11, 6, 14, 0), "Arsenal")], now);
		assert.deepEqual(badge, {
			text: "Sun",
			title: "Next: Spurs v Arsenal, Premier League\nSunday Dec 6, 2:00 PM",
		});
	});

	it("says today or tomorrow, and when the time isn't set", () => {
		assert.equal(
			kickoffBadge([fixture(new Date(2026, 11, 4, 19, 45), "Chelsea")], now)?.title,
			"Next: Spurs v Chelsea, Premier League\nToday, 7:45 PM",
		);
		assert.equal(
			kickoffBadge([fixture(new Date(2026, 11, 5, 12, 0), "Chelsea", "TBD")], now)?.title,
			"Next: Spurs v Chelsea, Premier League\nTomorrow, time to be confirmed",
		);
	});

	it("is undefined with nothing coming up", () => {
		assert.equal(kickoffBadge([fixture(new Date(2026, 11, 1, 15, 0), "Done", "FT")], now), undefined);
	});
});
