/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { darkenSvg, darkPalettes } from "./darken.ts";

function lightness(hex: string): number {
	const digits = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit).join("") : hex.slice(1);
	const channels = [0, 2, 4].map((start) => Number.parseInt(digits.slice(start, start + 2), 16));
	return (Math.max(...channels) + Math.min(...channels)) / 2 / 255;
}

describe("darkenSvg", () => {
	it("swaps each color from the palette and leaves the rest", () => {
		const svg = `<path fill="#FFF" d="M0 0"/><use href="#abc"/><stop stop-color='#fff'/><g fill="url(#a)" stroke="none"/>`;
		assert.equal(
			darkenSvg(svg, { "#fff": "#111111", "stop-color:#fff": "#222222" }),
			`<path fill="#111111" d="M0 0"/><use href="#abc"/><stop stop-color='#222222'/><g fill="url(#a)" stroke="none"/>`,
		);
	});

	it("refuses a color the palette doesn't list", () => {
		assert.throws(() => darkenSvg(`<path fill="#123456"/>`, {}), /#123456/);
	});
});

describe("dark palettes", () => {
	it("give Dots a dark ground with light dots", () => {
		assert.ok(lightness(darkPalettes.dots["#fff"] ?? "#fff") < 0.15);
		assert.ok(lightness(darkPalettes.dots["#524da1"] ?? "#000") > 0.7);
	});

	it("give Clock a dark face with lighter rings", () => {
		assert.ok(lightness(darkPalettes.clock["#f0f0f0"] ?? "#fff") < 0.15);
		assert.ok(lightness(darkPalettes.clock["#3498db"] ?? "#000") > lightness("#3498db"));
	});
});
