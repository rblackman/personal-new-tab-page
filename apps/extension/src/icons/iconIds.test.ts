/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Icons } from "../storage/icons";
import type { Settings } from "../storage/settings";
import {
	iconFor,
	iconIdFor,
	iconIdsForAddresses,
	iconsToSave,
	pruneIcons,
	readIcons,
	withAddressIds,
} from "./iconIds.ts";

const reddit = "https://www.reddit.com/";
const redditPng = "data:image/png;base64,AA";
const otherPng = "data:image/png;base64,BB";

function settingsWith(icon: string): Settings {
	return [{ title: "Links", links: [{ text: "Reddit", href: reddit, icon }] }];
}

describe("iconIdFor", () => {
	it("gives the same short id for an address in every browser and every version", () => {
		// Pinned: a change here strands every icon already stored under the old id.
		assert.equal(iconIdFor(reddit), "33381c47");
		assert.equal(iconIdFor("https://mail.google.com/"), "927d1f3a");
	});

	it("ignores case in the host, a missing trailing slash and spaces", () => {
		assert.equal(iconIdFor(" https://WWW.Reddit.com "), iconIdFor(reddit));
	});

	it("gives different addresses different ids", () => {
		assert.notEqual(iconIdFor(reddit), iconIdFor("https://www.reddit.com/r/coys/"));
	});
});

describe("iconFor", () => {
	it("shows this browser's icon for the address even when the settings name none", () => {
		assert.equal(iconFor({ [iconIdFor(reddit)]: redditPng }, { href: reddit }), redditPng);
	});

	it("shows the letter when this browser has no icon for the link", () => {
		assert.equal(iconFor({}, { href: reddit }), undefined);
	});

	it("ignores the id the synced settings name", () => {
		// The settings may name another site's id, left behind when the link's address was edited.
		const gmailId = iconIdFor("https://mail.google.com/");
		const link = settingsWith(gmailId)[0]?.links[0];
		assert.ok(link);
		assert.equal(iconFor({ [gmailId]: otherPng }, link), undefined);
		assert.equal(iconFor({ [gmailId]: otherPng, [iconIdFor(reddit)]: redditPng }, link), redditPng);
	});
});

describe("pruneIcons", () => {
	it("keeps only the icons for the links' addresses", () => {
		const icons = { [iconIdFor(reddit)]: redditPng, a1b2c3d4: otherPng, deadbeef: otherPng };
		assert.deepEqual(pruneIcons(icons, settingsWith("a1b2c3d4")), { [iconIdFor(reddit)]: redditPng });
	});

	it("keeps the address's icon when the settings name none", () => {
		const settings: Settings = [{ title: "Links", links: [{ text: "Reddit", href: reddit }] }];
		assert.deepEqual(pruneIcons({ [iconIdFor(reddit)]: redditPng }, settings), { [iconIdFor(reddit)]: redditPng });
	});

	it("drops the icon once no link has that address", () => {
		const settings: Settings = [
			{ title: "Links", links: [{ text: "Spurs", href: "https://www.tottenhamhotspur.com/" }] },
		];
		assert.deepEqual(pruneIcons({ [iconIdFor(reddit)]: redditPng }, settings), {});
	});
});

describe("icons across two browsers that share synced settings", () => {
	it("keeps each browser's icon when the other one finds the site's icon again", () => {
		// Each browser finds the icon on its own and saves settings naming the id it used. Before ids
		// came from the address, the second save pointed the first browser's links at an id it never had.
		const laptop: Icons = { [iconIdFor(reddit)]: redditPng };
		const work: Icons = { [iconIdFor(reddit)]: otherPng };
		const syncedFromWork = settingsWith(iconIdFor(reddit));

		const link = syncedFromWork[0]?.links[0];
		assert.ok(link);
		assert.equal(iconFor(laptop, link), redditPng);
		assert.equal(iconFor(work, link), otherPng);
		// And the laptop's next save keeps its icon.
		assert.deepEqual(pruneIcons(laptop, syncedFromWork), laptop);
	});

	it("keeps this browser's icons when settings arrive from one that never found them", () => {
		// The laptop found Reddit's icon. The work computer never did, so its settings name no icon,
		// and any save there syncs them over the laptop's. The icon must still show and survive a save.
		const laptop: Icons = { [iconIdFor(reddit)]: redditPng };
		const syncedFromWork: Settings = [{ title: "Links", links: [{ text: "Reddit", href: reddit }] }];

		const link = syncedFromWork[0]?.links[0];
		assert.ok(link);
		assert.equal(iconFor(laptop, link), redditPng);
		assert.deepEqual(pruneIcons(laptop, syncedFromWork), laptop);
	});

	it("doesn't change another computer's icons when one computer changes its own", () => {
		// The laptop uploads a new Reddit icon and edits Gmail's address to the inbox. The settings it
		// syncs still name the ids older versions wrote, including Gmail's old address id.
		const gmail = "https://mail.google.com/";
		const inbox = "https://mail.google.com/mail/u/0/#inbox";
		const work: Icons = { [iconIdFor(reddit)]: redditPng, [iconIdFor(gmail)]: otherPng };
		const fromLaptop: Settings = [
			{
				title: "Links",
				links: [
					{ text: "Reddit", href: reddit, icon: iconIdFor(reddit) },
					{ text: "Gmail", href: inbox, icon: iconIdFor(gmail) },
				],
			},
		];
		const [redditLink, gmailLink] = fromLaptop[0]?.links ?? [];
		assert.ok(redditLink && gmailLink);
		// Work keeps its own Reddit icon and shows Gmail's letter until it finds one for the inbox,
		// never the icon of the address Gmail used to have.
		assert.equal(iconFor(work, redditLink), redditPng);
		assert.equal(iconFor(work, gmailLink), undefined);
	});

	it("moves an icon saved under an old random id to its address's id", () => {
		const laptop: Icons = { a1b2c3d4: redditPng };
		const moved = withAddressIds(laptop, settingsWith("a1b2c3d4"));
		assert.deepEqual(moved, { a1b2c3d4: redditPng, [iconIdFor(reddit)]: redditPng });

		// Settings from the other browser now name the address's id, and the icon is still here.
		const syncedFromWork = settingsWith(iconIdFor(reddit));
		const link = syncedFromWork[0]?.links[0];
		assert.ok(moved && link);
		assert.equal(iconFor(moved, link), redditPng);
		assert.deepEqual(pruneIcons(moved, syncedFromWork), { [iconIdFor(reddit)]: redditPng });
	});

	it("leaves icons alone when there is nothing to move", () => {
		assert.equal(withAddressIds({ [iconIdFor(reddit)]: redditPng }, settingsWith(iconIdFor(reddit))), undefined);
		assert.equal(withAddressIds({}, settingsWith("a1b2c3d4")), undefined);
	});

	it("doesn't replace an icon already stored for the address", () => {
		const icons: Icons = { a1b2c3d4: otherPng, [iconIdFor(reddit)]: redditPng };
		assert.equal(withAddressIds(icons, settingsWith("a1b2c3d4")), undefined);
	});
});

describe("readIcons", () => {
	it("keeps the good icons when one stored entry is bad", () => {
		assert.deepEqual(readIcons({ a: redditPng, b: "data:,", c: 4 }), { a: redditPng });
	});

	it("reads anything that isn't a map as no icons", () => {
		assert.deepEqual(readIcons(undefined), {});
		assert.deepEqual(readIcons("x"), {});
		assert.deepEqual(readIcons([redditPng]), {});
	});
});

describe("iconIdsForAddresses", () => {
	it("leaves another site's id alone when a link names it", () => {
		const gmail = "https://mail.google.com/";
		const links = [
			{ href: reddit, icon: iconIdFor(gmail) },
			{ href: gmail, icon: iconIdFor(gmail) },
		];
		assert.deepEqual(iconIdsForAddresses(links, [reddit]), [iconIdFor(reddit)]);
	});

	it("names each address's id and every id a link to it names", () => {
		const links = [
			{ href: reddit, icon: "a1b2c3d4" },
			{ href: " https://WWW.reddit.com ", icon: "0badf00d" },
			{ href: "https://mail.google.com/", icon: "deadbeef" },
		];
		assert.deepEqual(
			new Set(iconIdsForAddresses(links, [reddit])),
			new Set([iconIdFor(reddit), "a1b2c3d4", "0badf00d"]),
		);
	});

	it("covers both addresses when a link's address changed", () => {
		const gmail = "https://mail.google.com/";
		assert.deepEqual(new Set(iconIdsForAddresses([], [reddit, gmail])), new Set([iconIdFor(reddit), iconIdFor(gmail)]));
	});
});

describe("iconsToSave", () => {
	const id = iconIdFor(reddit);
	const gmail = "https://mail.google.com/";
	const settings: Settings = [
		{
			title: "Links",
			links: [
				{ text: "Reddit", href: reddit },
				{ text: "Gmail", href: gmail },
			],
		},
	];

	it("keeps icons another page stored and adds the ones found here", () => {
		const stored: Icons = { [iconIdFor(gmail)]: otherPng };
		assert.deepEqual(iconsToSave(stored, {}, { [id]: redditPng }, [], settings), {
			[iconIdFor(gmail)]: otherPng,
			[id]: redditPng,
		});
	});

	it("brings back an icon this page shows that another page dropped", () => {
		assert.deepEqual(iconsToSave({}, { [id]: redditPng }, { [id]: redditPng }, [], settings), { [id]: redditPng });
	});

	it("leaves out an icon removed on this page", () => {
		assert.deepEqual(iconsToSave({ [id]: redditPng }, { [id]: redditPng }, {}, [], settings), {});
	});

	it("leaves out a removed icon the background worker copied after this page loaded", () => {
		// The page loaded only the old random id; the worker then copied it to the address's id.
		const stored: Icons = { a1b2c3d4: redditPng, [id]: redditPng };
		const removed = [id, "a1b2c3d4"];
		assert.deepEqual(iconsToSave(stored, { a1b2c3d4: redditPng }, {}, removed, settings), {});
	});

	it("keeps an icon removed and then found again, even when it's the same image", () => {
		assert.deepEqual(iconsToSave({ [id]: redditPng }, { [id]: redditPng }, { [id]: redditPng }, [id], settings), {
			[id]: redditPng,
		});
	});

	it("stores an icon found again after it was removed", () => {
		assert.deepEqual(iconsToSave({ [id]: redditPng }, { [id]: redditPng }, { [id]: otherPng }, [id], settings), {
			[id]: otherPng,
		});
	});
});
