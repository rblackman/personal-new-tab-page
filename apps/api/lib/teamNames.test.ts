import assert from "node:assert/strict";
import { describe, it } from "node:test";
import abbreviateTeamName, { fallbackAbbreviation } from "./abbreviateTeamName.ts";
import shortenTeamName from "./shortenTeamName.ts";

describe("abbreviateTeamName", () => {
	it("knows Hull City by the name API-Football sends now", () => {
		assert.equal(abbreviateTeamName("Hull City"), "HUL");
		assert.equal(abbreviateTeamName("Hull"), "HUL");
	});

	it("keeps the codes that used to clash apart", () => {
		assert.notEqual(abbreviateTeamName("Blackburn"), abbreviateTeamName("Blackpool"));
		assert.notEqual(abbreviateTeamName("Burnley"), abbreviateTeamName("Burton"));
		assert.notEqual(abbreviateTeamName("Bristol City"), abbreviateTeamName("Bristol Rovers"));
	});

	it("makes a three letter code for a team it doesn't know", () => {
		assert.equal(abbreviateTeamName("Wrexham"), "WRE");
		assert.equal(abbreviateTeamName("AFC Bournemouth"), "BOU");
	});

	it("doesn't treat object keys as team names", () => {
		assert.equal(abbreviateTeamName("constructor"), "CON");
	});
});

describe("fallbackAbbreviation", () => {
	it("skips club suffixes and punctuation", () => {
		assert.equal(fallbackAbbreviation("FC Copenhagen"), "COP");
		assert.equal(fallbackAbbreviation("Brighton & Hove Albion"), "BRI");
	});

	it("still returns something for a name with no letters", () => {
		assert.equal(fallbackAbbreviation("1860"), "186");
	});
});

describe("shortenTeamName", () => {
	it("shortens Hull City", () => {
		assert.equal(shortenTeamName("Hull City"), "Hull");
	});

	it("leaves names it doesn't know alone", () => {
		assert.equal(shortenTeamName("Wrexham"), "Wrexham");
	});
});
