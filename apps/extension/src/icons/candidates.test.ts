/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	headLinkCandidates,
	manifestCandidates,
	originPattern,
	parseSizes,
	rankCandidates,
	resolveIconUrl,
} from "./candidates.ts";

describe("parseSizes", () => {
	it("reads the largest side", () => {
		assert.equal(parseSizes("16x16 32x32"), 32);
		assert.equal(parseSizes("192x180"), 192);
	});

	it("reads any as scalable and missing as unknown", () => {
		assert.equal(parseSizes("any"), Number.POSITIVE_INFINITY);
		assert.equal(parseSizes(undefined), 0);
		assert.equal(parseSizes("bogus"), 0);
	});
});

describe("resolveIconUrl", () => {
	it("resolves relative paths against the base", () => {
		assert.equal(resolveIconUrl("/icons/a.png", "https://example.com/app/"), "https://example.com/icons/a.png");
		assert.equal(resolveIconUrl("a.png", "https://example.com/app/manifest.json"), "https://example.com/app/a.png");
	});

	it("keeps only http and https", () => {
		assert.equal(resolveIconUrl("javascript:alert(1)", "https://example.com/"), undefined);
		assert.equal(resolveIconUrl("data:image/png;base64,AAAA", "https://example.com/"), undefined);
	});
});

describe("manifestCandidates", () => {
	it("keeps icons for any purpose and skips maskable-only ones", () => {
		const manifest = {
			name: "Example",
			icons: [
				{ src: "/a-192.png", sizes: "192x192" },
				{ src: "/mask.png", sizes: "512x512", purpose: "maskable" },
				{ src: "/both.png", sizes: "96x96", purpose: "any maskable" },
			],
		};
		assert.deepEqual(manifestCandidates(manifest, "https://example.com/manifest.json"), [
			{ url: "https://example.com/a-192.png", size: 192 },
			{ url: "https://example.com/both.png", size: 96 },
		]);
	});

	it("returns nothing for a manifest without icons or of the wrong shape", () => {
		assert.deepEqual(manifestCandidates({ name: "x" }, "https://example.com/m.json"), []);
		assert.deepEqual(manifestCandidates("not json", "https://example.com/m.json"), []);
		assert.deepEqual(manifestCandidates({ icons: [{ sizes: "1x1" }] }, "https://example.com/m.json"), []);
	});
});

describe("headLinkCandidates", () => {
	it("reads icon and touch icon links and ignores the rest", () => {
		const links = [
			{ rel: "icon", href: "/favicon-32.png", sizes: "32x32" },
			{ rel: "apple-touch-icon", href: "/touch.png" },
			{ rel: "stylesheet", href: "/site.css" },
			{ rel: "shortcut icon", href: "/favicon.ico" },
		];
		assert.deepEqual(headLinkCandidates(links, "https://example.com/page"), [
			{ url: "https://example.com/favicon-32.png", size: 32 },
			{ url: "https://example.com/touch.png", size: 180 },
			{ url: "https://example.com/favicon.ico", size: 0 },
		]);
	});
});

describe("rankCandidates", () => {
	it("prefers the smallest icon at least 64 px, then unknown, then the largest smaller one", () => {
		const ranked = rankCandidates([
			{ url: "a", size: 16 },
			{ url: "b", size: 512 },
			{ url: "c", size: 0 },
			{ url: "d", size: 96 },
			{ url: "e", size: 32 },
			{ url: "f", size: Number.POSITIVE_INFINITY },
		]);
		assert.deepEqual(
			ranked.map((candidate) => candidate.url),
			["f", "d", "b", "c", "e", "a"],
		);
	});

	it("drops duplicate addresses", () => {
		assert.equal(
			rankCandidates([
				{ url: "a", size: 64 },
				{ url: "a", size: 0 },
			]).length,
			1,
		);
	});
});

describe("originPattern", () => {
	it("builds a host permission pattern without the port or path", () => {
		assert.equal(originPattern("https://www.example.com:8443/a/b?c"), "https://www.example.com/*");
	});
});
