/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSearchShortcut, type ShortcutPress } from "./searchShortcut.ts";

const slash: ShortcutPress = {
	key: "/",
	altKey: false,
	ctrlKey: false,
	metaKey: false,
	defaultPrevented: false,
	typing: false,
	dialogOpen: false,
};

describe("isSearchShortcut", () => {
	it("takes a plain slash", () => {
		assert.equal(isSearchShortcut(slash), true);
	});

	it("ignores other keys and modified slashes", () => {
		assert.equal(isSearchShortcut({ ...slash, key: "?" }), false);
		assert.equal(isSearchShortcut({ ...slash, ctrlKey: true }), false);
		assert.equal(isSearchShortcut({ ...slash, metaKey: true }), false);
		assert.equal(isSearchShortcut({ ...slash, altKey: true }), false);
	});

	it("leaves a slash typed in a field, or behind an open dialog, alone", () => {
		assert.equal(isSearchShortcut({ ...slash, typing: true }), false);
		assert.equal(isSearchShortcut({ ...slash, dialogOpen: true }), false);
		assert.equal(isSearchShortcut({ ...slash, defaultPrevented: true }), false);
	});
});
