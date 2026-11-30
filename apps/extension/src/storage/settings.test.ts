/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSettings, stringifySettings } from "./settings.ts";

const valid = [
	{
		title: "Left",
		links: [
			{
				text: "Reddit",
				href: "https://www.reddit.com/",
				icon: "reddit",
				subLinks: [{ text: "COYS", href: "https://www.reddit.com/r/coys/" }],
			},
		],
	},
	{ title: "Right", links: [] },
];

describe("parseSettings", () => {
	it("treats nothing stored as no links, not an error", () => {
		assert.deepEqual(parseSettings(undefined), { ok: true, settings: [] });
		assert.deepEqual(parseSettings(""), { ok: true, settings: [] });
	});

	it("reads valid settings", () => {
		assert.deepEqual(parseSettings(JSON.stringify(valid)), { ok: true, settings: valid });
	});

	it("round-trips through stringifySettings", () => {
		assert.deepEqual(parseSettings(stringifySettings(valid)), { ok: true, settings: valid });
	});

	it("falls back to no links on invalid JSON", () => {
		const result = parseSettings("[{");
		assert.equal(result.ok, false);
		assert.deepEqual(result.settings, []);
	});

	it("falls back to no links on the wrong shape and says where", () => {
		const result = parseSettings(JSON.stringify([{ title: "Left", links: [{ text: "No href", icon: "x" }] }]));
		assert.equal(result.ok, false);
		assert.deepEqual(result.settings, []);
		if (!result.ok) {
			assert.match(result.problem, /href/);
		}
	});

	it("rejects a value that isn't text", () => {
		assert.equal(parseSettings(42).ok, false);
	});
});
