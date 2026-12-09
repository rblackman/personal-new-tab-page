/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Settings } from "../../storage/settings";
import {
	type DraftColumn,
	draftProblem,
	fromDraft,
	hrefProblem,
	linksWithoutIcon,
	moveLinks,
	normalizeSettings,
	putLink,
	removeLink,
	toDraft,
} from "./editorState.ts";

const settings: Settings = [
	{
		title: "Work",
		links: [
			{ text: "Mail", href: "https://mail.example.com", icon: "a1b2c3d4" },
			{
				text: "Docs",
				href: "https://docs.example.com",
				subLinks: [{ text: "New", href: "https://docs.example.com/new" }],
			},
		],
	},
];

function texts(columns: DraftColumn[]): string[][] {
	return columns.map((column) => column.links.map((link) => link.text));
}

describe("toDraft and fromDraft", () => {
	it("round-trips settings and pads to two columns", () => {
		const draft = toDraft(settings);
		assert.equal(draft.length, 2);
		assert.equal(draft[1]?.title, "More links");
		assert.deepEqual(fromDraft(draft), [...settings, { title: "More links", links: [] }]);
	});

	it("trims text and drops empty extra columns", () => {
		const draft = toDraft([...settings, { title: "Two", links: [] }, { title: "Three", links: [] }]);
		const first = draft[0];
		assert.ok(first);
		first.title = "  Work  ";
		assert.equal(fromDraft(draft).length, 2);
		assert.equal(fromDraft(draft)[0]?.title, "Work");
	});

	it("leaves out empty icons and sub-links", () => {
		const [column] = toDraft([{ title: "A", links: [{ text: "X", href: "https://x.example", subLinks: [] }] }]);
		assert.ok(column);
		assert.deepEqual(fromDraft([column])[0]?.links[0], { text: "X", href: "https://x.example" });
	});
});

describe("normalizeSettings", () => {
	it("matches an unedited draft of one-column settings", () => {
		// The popup's first link makes one column, and the draft pads it to two. That padding alone
		// mustn't count as an edit, or an icon-only save would write the links back.
		assert.deepEqual(fromDraft(toDraft(settings)), normalizeSettings(settings));
		assert.notDeepEqual(fromDraft(toDraft(settings)), settings);
	});

	it("trims text the way a save would", () => {
		const padded: Settings = [{ title: " Links ", links: [{ text: " Reddit ", href: "https://www.reddit.com/ " }] }];
		assert.deepEqual(normalizeSettings(padded)[0]?.links[0], { text: "Reddit", href: "https://www.reddit.com/" });
	});
});

describe("hrefProblem and draftProblem", () => {
	it("accepts only full http and https addresses", () => {
		assert.equal(hrefProblem("https://example.com"), undefined);
		assert.equal(hrefProblem(" http://example.com/a "), undefined);
		assert.ok(hrefProblem(""));
		assert.ok(hrefProblem("example.com"));
		assert.ok(hrefProblem("javascript:alert(1)"));
	});

	it("names the link with the problem", () => {
		const draft = toDraft(settings);
		const docs = draft[0]?.links[1];
		assert.ok(docs);
		assert.equal(draftProblem(draft), undefined);
		const broken = putLink(draft, "", { ...docs, subLinks: [{ key: "s", text: "Bad", href: "ftp://x" }] });
		assert.match(draftProblem(broken) ?? "", /^Docs, Bad:/);
	});
});

describe("moveLinks", () => {
	it("reorders within a column", () => {
		const draft = toDraft(settings);
		const [mail, docs] = draft[0]?.links ?? [];
		assert.ok(mail && docs);
		const moved = moveLinks(draft, [docs.key], {
			columnKey: draft[0]?.key ?? "",
			key: mail.key,
			dropPosition: "before",
		});
		assert.deepEqual(texts(moved), [["Docs", "Mail"], []]);
	});

	it("moves to another column, including an empty one", () => {
		const draft = toDraft(settings);
		const mail = draft[0]?.links[0];
		assert.ok(mail);
		const moved = moveLinks(draft, [mail.key], { columnKey: draft[1]?.key ?? "" });
		assert.deepEqual(texts(moved), [["Docs"], ["Mail"]]);
	});

	it("does nothing when dropped on itself", () => {
		const draft = toDraft(settings);
		const mail = draft[0]?.links[0];
		assert.ok(mail);
		const moved = moveLinks(draft, [mail.key], {
			columnKey: draft[0]?.key ?? "",
			key: mail.key,
			dropPosition: "after",
		});
		assert.equal(moved, draft);
	});
});

describe("icons", () => {
	it("lists links whose icon isn't on this browser", () => {
		const draft = toDraft(settings);
		assert.deepEqual(
			linksWithoutIcon(draft, () => false).map((link) => link.text),
			["Mail", "Docs"],
		);
		assert.deepEqual(
			linksWithoutIcon(draft, (link) => link.icon === "a1b2c3d4").map((link) => link.text),
			["Docs"],
		);
	});

	it("removes a link by key", () => {
		const draft = toDraft(settings);
		const mail = draft[0]?.links[0];
		assert.ok(mail);
		assert.deepEqual(texts(removeLink(draft, mail.key)), [["Docs"], []]);
	});
});
