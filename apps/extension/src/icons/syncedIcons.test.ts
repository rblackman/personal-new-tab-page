/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Icons } from "../storage/icons";
import {
	iconChanges,
	isStaleSharedCopy,
	planSyncedIcons,
	readSyncedIcons,
	syncedIconBytes,
	syncedIconId,
	syncedIconKey,
	syncedIconMaxBytes,
	syncedIconsBudgetBytes,
	withSyncedIcons,
} from "./syncedIcons.ts";

const webp = (body: string): string => `data:image/webp;base64,${body}`;
const png = (body: string): string => `data:image/png;base64,${body}`;

/** A WebP data URL whose sync item takes about `bytes`. */
function iconOfSize(id: string, bytes: number): string {
	const base = syncedIconBytes(id, webp(""));
	return webp("A".repeat(Math.max(0, bytes - base)));
}

/** As many shared icons of `bytes` each as fit the budget, under made-up ids. */
function fill(bytes: number): Icons {
	const icons: Icons = {};
	for (let index = 0; (index + 1) * bytes <= syncedIconsBudgetBytes; index++) {
		const id = index.toString(16).padStart(8, "0");
		icons[id] = iconOfSize(id, bytes);
	}
	return icons;
}

describe("syncedIconId", () => {
	it("reads the address id back from a sync key", () => {
		assert.equal(syncedIconId(syncedIconKey("33381c47")), "33381c47");
	});

	it("ignores the links, other settings and keys that only look like icons", () => {
		assert.equal(syncedIconId("jsonData"), undefined);
		assert.equal(syncedIconId("theme"), undefined);
		assert.equal(syncedIconId("icon.reddit"), undefined);
		assert.equal(syncedIconId("icon.33381C47"), undefined);
	});
});

describe("syncedIconBytes", () => {
	it("counts the key and the value as JSON, as the browser does", () => {
		assert.equal(syncedIconBytes("33381c47", "ab"), "icon.33381c47".length + '"ab"'.length);
	});
});

describe("readSyncedIcons", () => {
	it("keeps only icon items holding an image data URL", () => {
		const items = {
			jsonData: "[]",
			theme: "dark",
			"icon.33381c47": webp("AA"),
			"icon.927d1f3a": png("BB"),
			"icon.00000001": "https://example.com/icon.png",
			"icon.00000002": 4,
		};
		assert.deepEqual(readSyncedIcons(items), { "33381c47": webp("AA"), "927d1f3a": png("BB") });
	});

	it("skips an icon larger than one this extension would share", () => {
		const id = "33381c47";
		assert.deepEqual(readSyncedIcons({ [syncedIconKey(id)]: iconOfSize(id, syncedIconMaxBytes + 1) }), {});
	});
});

describe("planSyncedIcons", () => {
	const used = new Set(["aaaaaaaa", "bbbbbbbb", "cccccccc"]);

	it("shares new icons and leaves the other shared ones alone", () => {
		const plan = planSyncedIcons({
			synced: { aaaaaaaa: webp("A") },
			uploads: { bbbbbbbb: webp("B") },
			removed: [],
			used,
		});
		assert.deepEqual(plan, { set: { bbbbbbbb: webp("B") }, remove: [], skipped: [] });
	});

	it("replaces an address's shared icon with a newer one", () => {
		const plan = planSyncedIcons({
			synced: { aaaaaaaa: webp("A") },
			uploads: { aaaaaaaa: webp("A2") },
			removed: [],
			used,
		});
		assert.deepEqual(plan, { set: { aaaaaaaa: webp("A2") }, remove: [], skipped: [] });
	});

	it("writes nothing when the shared icon is already the same", () => {
		const plan = planSyncedIcons({
			synced: { aaaaaaaa: webp("A") },
			uploads: { aaaaaaaa: webp("A") },
			removed: [],
			used,
		});
		assert.deepEqual(plan, { set: {}, remove: [], skipped: [] });
	});

	it("removes a removed icon and icons no link uses", () => {
		const plan = planSyncedIcons({
			synced: { aaaaaaaa: webp("A"), bbbbbbbb: webp("B"), dddddddd: webp("D") },
			uploads: {},
			removed: ["aaaaaaaa", "cccccccc"],
			used,
		});
		assert.deepEqual(plan.set, {});
		assert.deepEqual([...plan.remove].sort(), ["aaaaaaaa", "dddddddd"]);
	});

	it("prunes nothing when the links are unknown or empty, as on a computer they haven't synced to yet", () => {
		const synced = { aaaaaaaa: webp("A"), dddddddd: webp("D") };
		assert.deepEqual(planSyncedIcons({ synced, uploads: {}, removed: [], used: undefined }).remove, []);
		assert.deepEqual(planSyncedIcons({ synced, uploads: {}, removed: [], used: new Set() }).remove, []);
	});

	it("doesn't share an icon for an address no link has", () => {
		const plan = planSyncedIcons({ synced: {}, uploads: { dddddddd: webp("D") }, removed: [], used });
		assert.deepEqual(plan, { set: {}, remove: [], skipped: [] });
	});

	it("stops sharing new icons at the budget, without pushing out shared ones", () => {
		const synced = fill(4000);
		const room = syncedIconsBudgetBytes - Object.keys(synced).length * 4000;
		const plan = planSyncedIcons({
			synced,
			uploads: { bbbbbbbb: iconOfSize("bbbbbbbb", room - 10), cccccccc: iconOfSize("cccccccc", 100) },
			removed: [],
			used: new Set([...Object.keys(synced), "bbbbbbbb", "cccccccc"]),
		});
		assert.deepEqual(Object.keys(plan.set), ["bbbbbbbb"]);
		assert.deepEqual(plan.skipped, ["cccccccc"]);
		assert.deepEqual(plan.remove, []);
	});

	it("takes out an address's old shared icon when its new one doesn't fit", () => {
		const big = iconOfSize("aaaaaaaa", syncedIconMaxBytes + 1);
		const plan = planSyncedIcons({
			synced: { aaaaaaaa: webp("A") },
			uploads: { aaaaaaaa: big },
			removed: [],
			used,
		});
		assert.deepEqual(plan, { set: {}, remove: ["aaaaaaaa"], skipped: ["aaaaaaaa"] });
	});

	it("counts the room an address's old icon frees when replacing it", () => {
		const synced = fill(4000);
		const [first] = Object.keys(synced);
		assert.ok(first !== undefined);
		const plan = planSyncedIcons({
			synced,
			uploads: { [first]: iconOfSize(first, 4090) },
			removed: [],
			used: new Set(Object.keys(synced)),
		});
		assert.deepEqual(Object.keys(plan.set), [first]);
		assert.deepEqual(plan.skipped, []);
	});
});

describe("iconChanges", () => {
	it("lists added, changed and removed ids", () => {
		const before: Icons = { a: png("A"), b: png("B"), c: png("C") };
		const after: Icons = { a: png("A"), b: webp("B"), d: png("D") };
		assert.deepEqual(iconChanges(before, after), { changed: ["b", "d"], removed: ["c"] });
	});
});

describe("isStaleSharedCopy", () => {
	const synced = { aaaaaaaa: webp("A2") };

	it("spots an older shared copy of an icon another computer replaced", () => {
		assert.equal(isStaleSharedCopy("aaaaaaaa", webp("A1"), synced), true);
	});

	it("lets icons drawn here, the current copy and copies for new addresses through", () => {
		assert.equal(isStaleSharedCopy("aaaaaaaa", png("A3"), synced), false);
		assert.equal(isStaleSharedCopy("aaaaaaaa", webp("A2"), synced), false);
		assert.equal(isStaleSharedCopy("bbbbbbbb", webp("A1"), synced), false);
	});
});

describe("withSyncedIcons", () => {
	it("puts in the shared icons over this computer's own and keeps the rest", () => {
		assert.deepEqual(withSyncedIcons({ a: png("A"), b: png("B") }, { a: webp("A2"), c: webp("C") }), {
			a: webp("A2"),
			b: png("B"),
			c: webp("C"),
		});
	});
});
