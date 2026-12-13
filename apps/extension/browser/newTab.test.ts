// Browser checks for the new tab page: fitting a laptop window, zoom, keyboard use and the match
// details dialogs. Needs the setup in scripts/extensionHarness.ts; run with `pnpm test:browser`.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Extension, launchExtension, openNewTab, settle } from "../scripts/extensionHarness.ts";
import { contrastProblems, focusStop, overflow, saveShot, tabThrough, widestElements } from "./pageChecks.ts";

/**
 * The browser window's inner size on common laptop screens, after the taskbar or dock, the tab strip,
 * the address bar and the bookmarks bar.
 */
const laptopWindows = [
	{ name: "1366x768 laptop", width: 1366, height: 625 },
	{ name: "1440x900 laptop", width: 1440, height: 780 },
	{ name: "1920x1080 laptop at 125% scaling", width: 1536, height: 740 },
	{ name: "store screenshot size", width: 1280, height: 800 },
];

/** A window at a zoom level is the same as a window that many times smaller, in CSS pixels. */
const zoomedWindows = [
	{ name: "1280x800 at 200% zoom", width: 640, height: 400 },
	{ name: "1366x768 laptop at 200% zoom", width: 683, height: 312 },
	// WCAG 1.4.10: content reflows into 320 CSS px with no sideways scrolling (1280px at 400%).
	{ name: "1280px at 400% zoom", width: 320, height: 256 },
];

let extension: Extension;

before(async () => {
	extension = await launchExtension({ background: "prism", stubCrests: true });
});

after(async () => {
	await extension?.close();
});

describe("laptop windows", () => {
	for (const window of laptopWindows) {
		it(`fits a ${window.name} (${window.width}x${window.height}) without scrolling`, async () => {
			const page = await openNewTab(extension, { viewport: window });
			await saveShot(page, `fit-${window.width}x${window.height}`);
			const size = await overflow(page);
			assert.ok(
				size.scrollHeight <= size.innerHeight,
				`The page is ${size.scrollHeight}px tall in a ${size.innerHeight}px window, so it scrolls.`,
			);
			assert.ok(
				size.scrollWidth <= size.innerWidth,
				`The page is ${size.scrollWidth}px wide in a ${size.innerWidth}px window, so it scrolls sideways.`,
			);
			await page.close();
		});
	}
});

describe("zoom", () => {
	for (const window of zoomedWindows) {
		it(`doesn't scroll sideways in a ${window.name} (${window.width}x${window.height} CSS px)`, async () => {
			const page = await openNewTab(extension, { viewport: window });
			await saveShot(page, `zoom-${window.width}x${window.height}`);
			const size = await overflow(page);
			assert.ok(
				size.scrollWidth <= size.innerWidth,
				`The page is ${size.scrollWidth}px wide in a ${size.innerWidth}px window, so it scrolls sideways. ` +
					`Widest: ${(await widestElements(page)).join("; ")}`,
			);
			await page.close();
		});
	}

	it("keeps the match details dialog inside a 320px window", async () => {
		const page = await openNewTab(extension, { viewport: { width: 320, height: 256 } });
		await page
			.getByRole("button", { name: /Match details for/ })
			.first()
			.click();
		const dialog = page.locator("dialog[open]");
		await dialog.locator("#match-stats").waitFor();
		await settle(page);
		await saveShot(page, "zoom-320-match-details");
		const box = await dialog.boundingBox();
		assert.ok(box, "The dialog has no box");
		assert.ok(box.x >= 0 && box.x + box.width <= 320, `The dialog runs off the side: ${JSON.stringify(box)}`);
		const size = await overflow(page);
		assert.ok(
			size.scrollWidth <= size.innerWidth,
			`The page scrolls sideways under the dialog: ${size.scrollWidth}px. Widest: ${(await widestElements(page)).join("; ")}`,
		);
		await page.close();
	});
});

describe("keyboard", () => {
	it("shows the skip link on the first Tab and moves to the Tottenham section with it", async () => {
		const page = await openNewTab(extension, { viewport: laptopWindows[0] });
		await page.keyboard.press("Tab");
		const stop = await focusStop(page);
		assert.match(stop?.name ?? "", /Skip to Tottenham/);
		assert.ok(stop?.visible, "The skip link has focus but isn't on screen");
		await page.keyboard.press("Enter");
		const focused = await page.evaluate(() => document.activeElement?.id);
		assert.equal(focused, "tottenham");
		await page.close();
	});

	it("reaches every control with Tab, with focus always shown and on screen", async () => {
		const page = await openNewTab(extension, { viewport: laptopWindows[0] });
		const { stops, stuck } = await tabThrough(page);
		assert.equal(stuck, false, "Focus never left the page or came round, so it's stuck");
		const names = stops.map((stop) => stop.name).join("\n");
		assert.match(names, /Search/, "Tab never reached the search box");
		assert.match(names, /Mail"/, "Tab never reached the links");
		assert.match(names, /Match details for/, "Tab never reached a match details button");
		assert.match(names, /Match preview for/, "Tab never reached a match preview button");
		const noIndicator = stops.filter((stop) => !stop.indicator).map((stop) => stop.name);
		assert.deepEqual(noIndicator, [], "These show no focus outline");
		const covered = stops.filter((stop) => !stop.visible).map((stop) => stop.name);
		assert.deepEqual(covered, [], "These have focus but are off screen or covered");
		await page.close();
	});

	it('moves to the search box on "/"', async () => {
		const page = await openNewTab(extension, { viewport: laptopWindows[0] });
		// "/" works once the page has focus, as after a click on an empty part of it.
		await page.locator("main").click({ position: { x: 1, y: 1 } });
		await page.keyboard.press("/");
		const focused = await page.evaluate(() => document.activeElement?.id);
		assert.equal(focused, "web-search");
		await page.close();
	});

	it("opens match details with Enter, keeps focus inside and gives it back on Escape", async () => {
		const page = await openNewTab(extension, { viewport: laptopWindows[0] });
		const button = page.getByRole("button", { name: /Match details for/ }).first();
		const buttonName = (await button.textContent())?.trim();
		await button.focus();
		await page.keyboard.press("Enter");
		await page.locator("dialog[open] #match-stats").waitFor();
		const opened = await focusStop(page);
		assert.ok(opened?.inDialog, "Focus didn't move into the dialog");
		for (let press = 0; press < 15; press++) {
			await page.keyboard.press("Tab");
			const stop = await focusStop(page);
			assert.ok(stop === null || stop.inDialog, `Tab left the open dialog for ${stop?.name}`);
			if (stop) {
				assert.ok(stop.indicator, `${stop.name} in the dialog shows no focus outline`);
			}
		}
		await page.keyboard.press("Escape");
		await page.locator("dialog[open]").waitFor({ state: "detached" });
		const returned = await page.evaluate(() => document.activeElement?.textContent?.trim());
		assert.equal(returned, buttonName, "Focus didn't go back to the button that opened the dialog");
		await page.close();
	});
});

describe("match dialogs", () => {
	const dialogs = [
		{ button: /Match details for/, content: "match-stats", kind: "result" },
		{ button: /Match preview for/, content: "match-table", kind: "preview" },
	];

	for (const { button, content, kind } of dialogs) {
		for (const window of [laptopWindows[0], laptopWindows[3]]) {
			if (!window) {
				continue;
			}
			it(`shows the ${kind} dialog inside a ${window.name}, named and readable`, async () => {
				const page = await openNewTab(extension, { viewport: window });
				await page.getByRole("button", { name: button }).first().click();
				const dialog = page.locator("dialog[open]");
				await dialog.locator(`#${content}`).waitFor();
				await settle(page);

				const name = await page.getByRole("dialog").evaluate((element) => {
					const id = element.getAttribute("aria-labelledby");
					return id ? (document.getElementById(id)?.textContent ?? "") : "";
				});
				assert.ok(name.trim().length > 0, "The dialog has no accessible name");

				const box = await dialog.boundingBox();
				assert.ok(box, "The dialog has no box");
				assert.ok(
					box.y >= 0 && box.y + box.height <= window.height && box.x >= 0 && box.x + box.width <= window.width,
					`The dialog runs off the window: ${JSON.stringify(box)}`,
				);

				for (const scheme of ["light", "dark"] as const) {
					await page.emulateMedia({ colorScheme: scheme });
					await settle(page);
					await saveShot(page, `dialog-${kind}-${window.width}x${window.height}-${scheme}`);
					const problems = await contrastProblems(page);
					assert.deepEqual(problems, [], `Low contrast text in the ${kind} dialog in ${scheme} mode`);
				}
				await page.close();
			});
		}
	}

	it("closes when the backdrop is clicked", async () => {
		const page = await openNewTab(extension, { viewport: laptopWindows[3] });
		await page
			.getByRole("button", { name: /Match details for/ })
			.first()
			.click();
		await page.locator("dialog[open] #match-stats").waitFor();
		await page.mouse.click(4, 4);
		await page.locator("dialog[open]").waitFor({ state: "detached", timeout: 2000 });
		await page.close();
	});
});

describe("errors", () => {
	it("logs no errors and has no failed requests", () => {
		assert.deepEqual(extension.problems, []);
	});
});
