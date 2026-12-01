/// <reference types="node" />
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { darkenSvg, darkPalettes } from "../components/bg/darken.ts";
import {
	backgroundIds,
	enabledBackgrounds,
	hiddenFromEnabled,
	parseHiddenBackgrounds,
	pickBackground,
} from "./backgrounds.ts";

describe("parseHiddenBackgrounds", () => {
	it("treats nothing stored as every background on", () => {
		assert.deepEqual(parseHiddenBackgrounds(undefined), []);
		assert.deepEqual(parseHiddenBackgrounds("clock"), []);
	});

	it("keeps known ids in list order and drops the rest", () => {
		assert.deepEqual(parseHiddenBackgrounds(["triangle", "nope", 3, "clock", "clock"]), ["clock", "triangle"]);
	});
});

describe("pickBackground", () => {
	it("only picks backgrounds that are on", () => {
		const hidden = hiddenFromEnabled(["dots", "cheese"]);
		assert.equal(
			pickBackground(hidden, () => 0),
			"dots",
		);
		assert.equal(
			pickBackground(hidden, () => 0.99),
			"cheese",
		);
	});

	it("gives a plain page when every background is off", () => {
		assert.equal(
			pickBackground([...backgroundIds], () => 0.5),
			"none",
		);
	});

	it("round-trips between on and off", () => {
		assert.deepEqual(enabledBackgrounds(hiddenFromEnabled(["prism", "og"])), ["og", "prism"]);
	});
});

describe("shipped backgrounds", () => {
	it("lists every file in public/bg and has a light and dark style for each", () => {
		const files = readdirSync(new URL("../../public/bg", import.meta.url))
			.filter((name) => name.endsWith(".svg"))
			.map((name) => name.replace(/\.svg$/, ""))
			.sort();
		assert.deepEqual(files, [...backgroundIds].sort());

		const css = readFileSync(new URL("../components/bg/bg.module.css", import.meta.url), "utf8");
		for (const id of backgroundIds) {
			assert.match(css, new RegExp(`\\.${id} \\{[^}]*--bg-light: url\\("/bg/${id}\\.svg"\\)`));
			assert.match(css, new RegExp(`\\.${id} \\{[^}]*--bg-dark: url\\("/bg/dark/${id}\\.svg"\\)`));
		}
	});
});

describe("dark backgrounds", () => {
	it("are up to date with the light ones (run pnpm bg:dark if not)", () => {
		const lightDir = new URL("../../public/bg/", import.meta.url);
		const darkDir = new URL("dark/", lightDir);
		const darkFiles = readdirSync(darkDir)
			.filter((name) => name.endsWith(".svg"))
			.sort();
		assert.deepEqual(
			darkFiles,
			[...backgroundIds].sort().map((id) => `${id}.svg`),
		);
		for (const id of backgroundIds) {
			const name = `${id}.svg`;
			const light = readFileSync(new URL(name, lightDir), "utf8");
			assert.equal(readFileSync(new URL(name, darkDir), "utf8"), darkenSvg(light, darkPalettes[id]), name);
		}
	});
});
