// Browser checks for the options page. Needs the setup in scripts/extensionHarness.ts; run with
// `pnpm test:browser`.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Page } from "playwright";
import { type Extension, launchExtension, openNewTab, settle } from "../scripts/extensionHarness.ts";
import { contrastProblems, overflow, saveShot, tabThrough } from "./pageChecks.ts";

const window = { width: 1366, height: 625 };

let extension: Extension;

before(async () => {
	extension = await launchExtension({ background: "prism", stubCrests: true });
});

after(async () => {
	await extension?.close();
});

async function openOptions(colorScheme: "light" | "dark" = "light", viewport = window): Promise<Page> {
	const page = await extension.context.newPage();
	await page.setViewportSize(viewport);
	await page.emulateMedia({ colorScheme });
	await page.goto(`chrome-extension://${extension.id}/options.html`);
	await page.getByRole("heading", { name: "New tab settings" }).waitFor();
	await settle(page);
	return page;
}

describe("options page", () => {
	it("reaches every control with Tab, with focus always shown and on screen", async () => {
		const page = await openOptions();
		const { stops, stuck } = await tabThrough(page, 200);
		assert.equal(stuck, false, "Focus got caught in a loop or never left the page");
		assert.ok(stops.length > 0, "Tab reached no control on the page");
		const names = stops.map((stop) => stop.name).join("\n");
		assert.match(names, /Match system|Light|Dark/, "Tab never reached the theme choices");
		// Save stays disabled until something changes, so the last control on the page is the backup one.
		assert.match(names, /Back up or restore as JSON/, "Tab never reached the last control on the page");
		const noIndicator = stops.filter((stop) => !stop.indicator).map((stop) => stop.name);
		assert.deepEqual(noIndicator, [], "These show no focus outline");
		const covered = stops.filter((stop) => !stop.visible).map((stop) => stop.name);
		assert.deepEqual(covered, [], "These have focus but are off screen or covered");
		await page.close();
	});

	for (const scheme of ["light", "dark"] as const) {
		it(`keeps all text at WCAG AA contrast in ${scheme} mode`, async () => {
			const page = await openOptions(scheme);
			await saveShot(page, `options-${scheme}`);
			const problems = await contrastProblems(page);
			assert.deepEqual(problems, []);
			await page.close();
		});
	}

	it("doesn't scroll sideways at 400% zoom (320 CSS px)", async () => {
		const page = await openOptions("light", { width: 320, height: 256 });
		await saveShot(page, "options-zoom-320x256");
		const size = await overflow(page);
		assert.ok(
			size.scrollWidth <= size.innerWidth,
			`The page is ${size.scrollWidth}px wide in a ${size.innerWidth}px window, so it scrolls sideways.`,
		);
		await page.close();
	});

	it("saves a theme that an open new tab page then shows", async () => {
		const newTab = await openNewTab(extension, { viewport: window, colorScheme: "light" });
		const options = await openOptions();
		// The radio's input sits under its label, which takes the click, as it does for a person.
		await options.getByText("Dark", { exact: true }).click();
		assert.equal(await options.evaluate(() => document.documentElement.dataset.theme), "dark");
		await options.getByRole("button", { name: "Save" }).click();
		await options.getByText("Saved.").waitFor();
		await newTab.waitForFunction(() => document.documentElement.dataset.theme === "dark", undefined, {
			timeout: 3000,
		});
		await options.getByText("Match system", { exact: true }).click();
		await options.getByRole("button", { name: "Save" }).click();
		await options.getByText("Saved.").waitFor();
		await newTab.close();
		await options.close();
	});
});

describe("errors", () => {
	it("logs no errors and has no failed requests", () => {
		assert.deepEqual(extension.problems, []);
	});
});
