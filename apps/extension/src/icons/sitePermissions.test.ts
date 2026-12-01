/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { accessPatterns, originPattern } from "./candidates.ts";
import { iconSitePatterns, isCoveredBy } from "./sitePermissions.ts";

describe("icon site access", () => {
	it("covers every origin the options page can ask for", () => {
		const addresses = [
			"https://www.example.com/",
			"https://example.com:8443/a/b?c=d",
			"http://intranet.example/",
			"https://cdn.example.net/icons/icon-192.png",
			"https://xn--bcher-kva.example/",
		];
		for (const address of addresses) {
			for (const origin of [originPattern(address), ...accessPatterns(address)]) {
				assert.ok(isCoveredBy(origin, iconSitePatterns), `${origin} isn't in optional_host_permissions`);
			}
		}
	});

	it("is what wxt.config.ts puts in the manifest", () => {
		const config = readFileSync(new URL("../../wxt.config.ts", import.meta.url), "utf8");
		assert.match(config, /optional_host_permissions: \[\.\.\.iconSitePatterns\]/);
		assert.match(config, /from "\.\/src\/icons\/sitePermissions"/);
	});

	it("matches patterns the way the browser does for these forms", () => {
		assert.equal(isCoveredBy("https://a.example.com/*", ["https://*.example.com/*"]), true);
		assert.equal(isCoveredBy("https://example.com/*", ["https://*.example.com/*"]), true);
		assert.equal(isCoveredBy("https://evilexample.com/*", ["https://*.example.com/*"]), false);
		assert.equal(isCoveredBy("http://a.example/*", ["https://*/*"]), false);
		assert.equal(isCoveredBy("ftp://a.example/*", ["*://*/*"]), false);
		assert.equal(isCoveredBy("not a pattern", iconSitePatterns), false);
	});
});
