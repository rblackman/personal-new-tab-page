/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { darkenColor, darkenSvg } from "./darken.ts";

function lightness(hex: string): number {
	const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
	return (Math.max(...channels) + Math.min(...channels)) / 2 / 255;
}

describe("darkenColor", () => {
	it("turns white and black into dark greys", () => {
		assert.equal(darkenColor("#fff"), "#4d4d4d");
		assert.equal(darkenColor("#000000"), "#0f0f0f");
	});

	it("keeps the order of light and dark", () => {
		const shades = ["#fafafa", "#ebebeb", "#cbf2f3", "#7ce", "#004d66"].map(darkenColor);
		const levels = shades.map(lightness);
		assert.deepEqual(
			levels,
			[...levels].sort((a, b) => b - a),
		);
		assert.ok(levels.every((level) => level <= 0.31));
	});

	it("reads color names and both hex lengths", () => {
		assert.equal(darkenColor("red"), darkenColor("#ff0000"));
		assert.equal(darkenColor("#0CF"), darkenColor("#00ccff"));
	});

	it("refuses what it can't read", () => {
		assert.throws(() => darkenColor("rebeccapurple"));
		assert.throws(() => darkenColor("#12"));
	});
});

describe("darkenSvg", () => {
	it("changes color attributes and leaves the rest", () => {
		const svg = `<path fill="#fff" d="M0 0"/><use href="#abc"/><stop stop-color='red'/><g fill="url(#a)" stroke="none"/>`;
		assert.equal(
			darkenSvg(svg),
			`<path fill="#4d4d4d" d="M0 0"/><use href="#abc"/><stop stop-color='${darkenColor("red")}'/><g fill="url(#a)" stroke="none"/>`,
		);
	});
});
