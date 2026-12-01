/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseShowSearch, searchText } from "./search.ts";

describe("parseShowSearch", () => {
	it("is on by default", () => {
		assert.equal(parseShowSearch(undefined), true);
		assert.equal(parseShowSearch(true), true);
	});

	it("is off only when switched off", () => {
		assert.equal(parseShowSearch(false), false);
		assert.equal(parseShowSearch("false"), true);
		assert.equal(parseShowSearch(0), true);
	});
});

describe("searchText", () => {
	it("trims what was typed", () => {
		assert.equal(searchText("  spurs fixtures "), "spurs fixtures");
	});

	it("skips a blank box", () => {
		assert.equal(searchText(""), undefined);
		assert.equal(searchText("   "), undefined);
	});
});
