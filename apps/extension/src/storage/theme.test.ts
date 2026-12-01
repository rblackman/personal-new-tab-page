/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyTheme, parseTheme } from "./theme.ts";

describe("parseTheme", () => {
	it("keeps a known theme", () => {
		assert.equal(parseTheme("dark"), "dark");
		assert.equal(parseTheme("light"), "light");
	});

	it("falls back to the system theme", () => {
		assert.equal(parseTheme(undefined), "system");
		assert.equal(parseTheme("Dark"), "system");
		assert.equal(parseTheme(1), "system");
	});
});

describe("applyTheme", () => {
	it("sets data-theme to override, and removes it to follow the system", () => {
		const root = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
		applyTheme("dark", root);
		assert.equal(root.dataset.theme, "dark");
		applyTheme("system", root);
		assert.equal(root.dataset.theme, undefined);
	});
});
