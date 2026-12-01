/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Settings } from "../../storage/settings";
import { addableUrl, columnChoices, columnWithLink, suggestedName, withIcon, withLink } from "./quickAdd.ts";

const titles = ["Links", "More links"] as const;

const settings: Settings = [
	{ title: "Work", links: [{ text: "Mail", href: "https://mail.example.com/" }] },
	{ title: "Fun", links: [{ text: "News", href: "https://news.example.com/", icon: "icon1" }] },
];

describe("addableUrl", () => {
	it("keeps web pages", () => {
		assert.equal(addableUrl("https://example.com/page?x=1"), "https://example.com/page?x=1");
		assert.equal(addableUrl("http://example.com"), "http://example.com/");
	});

	it("skips browser pages and anything that isn't an address", () => {
		assert.equal(addableUrl("chrome://extensions/"), undefined);
		assert.equal(addableUrl("edge://settings"), undefined);
		assert.equal(addableUrl("chrome-extension://abc/newtab.html"), undefined);
		assert.equal(addableUrl("file:///tmp/a.html"), undefined);
		assert.equal(addableUrl("not a url"), undefined);
		assert.equal(addableUrl(undefined), undefined);
	});
});

describe("suggestedName", () => {
	it("uses the page title, tidied", () => {
		assert.equal(suggestedName("  Spurs   news ", "https://example.com/"), "Spurs news");
	});

	it("falls back to the host", () => {
		assert.equal(suggestedName("", "https://www.example.com/a"), "example.com");
		assert.equal(suggestedName(undefined, "https://docs.example.com/"), "docs.example.com");
	});

	it("shortens a long title", () => {
		const name = suggestedName("a".repeat(100), "https://example.com/");
		assert.equal(name.length, 60);
		assert.ok(name.endsWith("…"));
	});
});

describe("columnChoices", () => {
	it("offers the two shown columns by title", () => {
		assert.deepEqual(columnChoices(settings, titles), [
			{ index: 0, title: "Work" },
			{ index: 1, title: "Fun" },
		]);
	});

	it("names missing or untitled columns as the options page does", () => {
		assert.deepEqual(columnChoices([], titles), [
			{ index: 0, title: "Links" },
			{ index: 1, title: "More links" },
		]);
		assert.deepEqual(columnChoices([{ title: " ", links: [] }], titles), [
			{ index: 0, title: "Links" },
			{ index: 1, title: "More links" },
		]);
	});
});

describe("columnWithLink", () => {
	it("finds an address already saved, however it's written", () => {
		assert.equal(columnWithLink(settings, "https://news.example.com"), "Fun");
		assert.equal(columnWithLink(settings, "https://other.example.com/"), undefined);
	});
});

describe("withLink", () => {
	it("adds to the end of a column without changing the original", () => {
		const next = withLink(settings, 0, { text: "Docs", href: "https://docs.example.com/" }, titles);
		assert.deepEqual(
			next[0]?.links.map((link) => link.text),
			["Mail", "Docs"],
		);
		assert.equal(settings[0]?.links.length, 1);
	});

	it("adds the columns it needs", () => {
		const next = withLink([], 1, { text: "Docs", href: "https://docs.example.com/" }, titles);
		assert.deepEqual(next, [
			{ title: "Links", links: [] },
			{ title: "More links", links: [{ text: "Docs", href: "https://docs.example.com/" }] },
		]);
	});
});

describe("withIcon", () => {
	it("gives the icon to the newest matching link without one", () => {
		const added = withLink(settings, 1, { text: "Mail again", href: "https://mail.example.com/" }, titles);
		const next = withIcon(added, "https://mail.example.com/", "icon2");
		assert.equal(next[1]?.links[1]?.icon, "icon2");
		assert.equal(next[0]?.links[0]?.icon, undefined);
	});

	it("leaves links that already have an icon", () => {
		const next = withIcon(settings, "https://news.example.com/", "icon2");
		assert.equal(next[1]?.links[0]?.icon, "icon1");
	});
});
