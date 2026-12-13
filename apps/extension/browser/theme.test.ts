// Browser checks for the theme setting, dark mode and the backgrounds. Needs the setup in
// scripts/extensionHarness.ts; run with `pnpm test:browser`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import type { Page } from "playwright";
import {
	backgroundIds,
	type Extension,
	launchExtension,
	openNewTab,
	storageKeys,
	type Theme,
} from "../scripts/extensionHarness.ts";
import { contrastProblems, saveShot } from "./pageChecks.ts";

const window = { width: 1366, height: 625 };

let extension: Extension;

before(async () => {
	extension = await launchExtension({ background: "prism", stubCrests: true });
});

after(async () => {
	await extension?.close();
});

interface Shown {
	dataTheme: string | undefined;
	colorScheme: string;
	pageBackground: string;
	backgroundImage: string;
}

/** What the page shows: its theme attribute, the color scheme in use and the background. */
function shown(page: Page): Promise<Shown> {
	return page.evaluate(() => {
		const bg = document.querySelector("main")?.closest("[class*='bg']");
		return {
			dataTheme: document.documentElement.dataset.theme,
			colorScheme: getComputedStyle(document.documentElement).colorScheme,
			pageBackground: getComputedStyle(document.body).backgroundColor,
			backgroundImage: bg ? getComputedStyle(bg).backgroundImage : "",
		};
	});
}

/** --page-bg from global.css, as getComputedStyle reports it. */
const pageBackgrounds = { light: "rgb(255, 255, 255)", dark: "rgb(18, 23, 29)" };

describe("theme setting", () => {
	for (const scheme of ["light", "dark"] as const) {
		for (const theme of ["system", "light", "dark"] as const satisfies Theme[]) {
			const expected = theme === "system" ? scheme : theme;
			it(`shows ${expected} with the theme on ${theme} and the system in ${scheme} mode`, async () => {
				await extension.setSync({ [storageKeys.theme]: theme });
				const page = await openNewTab(extension, { viewport: window, colorScheme: scheme });
				const result = await shown(page);
				assert.equal(result.pageBackground, pageBackgrounds[expected]);
				const darkFile = result.backgroundImage.includes("/bg/dark/");
				assert.equal(darkFile, expected === "dark", `Wrong background file: ${result.backgroundImage}`);
				await page.close();
			});
		}
	}

	it("follows a theme saved while the page is open", async () => {
		await extension.setSync({ [storageKeys.theme]: "light" });
		const page = await openNewTab(extension, { viewport: window, colorScheme: "light" });
		await extension.setSync({ [storageKeys.theme]: "dark" });
		await page.waitForFunction(() => document.documentElement.dataset.theme === "dark", undefined, { timeout: 3000 });
		const result = await shown(page);
		assert.equal(result.pageBackground, pageBackgrounds.dark);
		await page.close();
		await extension.setSync({ [storageKeys.theme]: "system" });
	});
});

describe("contrast", () => {
	for (const scheme of ["light", "dark"] as const) {
		it(`keeps all text at WCAG AA contrast in ${scheme} mode`, async () => {
			await extension.setSync({ [storageKeys.theme]: "system" });
			const page = await openNewTab(extension, { viewport: window, colorScheme: scheme });
			const problems = await contrastProblems(page);
			assert.deepEqual(problems, []);
			await page.close();
		});
	}
});

describe("backgrounds", () => {
	it("lists the same backgrounds as src/storage/backgrounds.ts", () => {
		const source = readFileSync(new URL("../src/storage/backgrounds.ts", import.meta.url), "utf8");
		const list = /export const backgroundIds = \[([^\]]*)\]/.exec(source)?.[1] ?? "";
		const ids = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
		assert.deepEqual(ids, [...backgroundIds]);
	});

	for (const id of backgroundIds) {
		for (const scheme of ["light", "dark"] as const) {
			it(`loads the ${id} background in ${scheme} mode`, async () => {
				const others = backgroundIds.filter((other) => other !== id);
				await extension.setSync({ [storageKeys.hiddenBackgrounds]: others, [storageKeys.theme]: "system" });
				const page = await openNewTab(extension, { viewport: window, colorScheme: scheme });
				await saveShot(page, `background-${id}-${scheme}`);
				const { backgroundImage } = await shown(page);
				const file = scheme === "dark" ? `/bg/dark/${id}.svg` : `/bg/${id}.svg`;
				assert.ok(backgroundImage.includes(file), `Expected ${file}, got ${backgroundImage}`);
				const url = /url\("([^"]+)"\)/.exec(backgroundImage)?.[1] ?? "";
				const size = await page.evaluate(async (src) => {
					const image = new Image();
					image.src = src;
					await image.decode();
					return { width: image.naturalWidth, height: image.naturalHeight };
				}, url);
				assert.ok(size.width > 0 && size.height > 0, `${file} didn't draw`);
				await page.close();
			});
		}
	}
});

describe("errors", () => {
	it("logs no errors and has no failed requests", () => {
		assert.deepEqual(extension.problems, []);
	});
});
