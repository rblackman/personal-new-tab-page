import assert from "node:assert/strict";
import { describe, it } from "node:test";
import decodeEntities, { decodeName } from "./decodeEntities.ts";

describe("decodeEntities", () => {
	it("decodes the escapes upstream sends in names", () => {
		assert.equal(decodeEntities("L. O&apos;Nien"), "L. O'Nien");
		assert.equal(decodeEntities("L. O&#39;Nien"), "L. O'Nien");
		assert.equal(decodeEntities("L. O&#x27;Nien"), "L. O'Nien");
		assert.equal(decodeEntities("Brighton &amp; Hove Albion"), "Brighton & Hove Albion");
	});

	it("decodes a name escaped twice", () => {
		assert.equal(decodeEntities("L. O&amp;apos;Nien"), "L. O'Nien");
	});

	it("leaves plain text and unknown entities alone", () => {
		assert.equal(decodeEntities("Lucá James Williams-Barnett"), "Lucá James Williams-Barnett");
		assert.equal(decodeEntities("A & B"), "A & B");
		assert.equal(decodeEntities("&bogus; &#0;"), "&bogus; &#0;");
	});
});

describe("decodeName", () => {
	it("passes a missing name through", () => {
		assert.equal(decodeName(null), null);
		assert.equal(decodeName("M. O&apos;Riley"), "M. O'Riley");
	});
});
