// Takes the Chrome Web Store and Edge Add-ons screenshots with Playwright, and copies the promo tile
// and store logo from store/ next to them.
// Run by .github/workflows/store-assets.yml, which also shows the setup it needs (see
// extensionHarness.ts). Writes the PNGs to .output/store-assets.
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { launchExtension, openNewTab, settle } from "./extensionHarness.ts";

/** The stores take 1280x800 screenshots; Chrome allows 5, Edge 10. */
const viewport = { width: 1280, height: 800 };

const outputDir = new URL("../.output/store-assets/", import.meta.url).pathname;
/** Chrome's small promo tile and Edge's 300 px store logo, from store/. */
const storeArt = ["promo-tile-440x280.png", "store-logo-300.png"];

async function shoot(page: Page, name: string): Promise<void> {
	await settle(page);
	await page.screenshot({ path: join(outputDir, name) });
	console.log(`Wrote .output/store-assets/${name}`);
}

async function openDialog(page: Page, name: RegExp, contentId: string): Promise<void> {
	await page.getByRole("button", { name }).first().click();
	await page.locator(`dialog[open] #${contentId}`).waitFor();
}

async function closeDialog(page: Page): Promise<void> {
	await page.keyboard.press("Escape");
	await page.locator("dialog[open]").waitFor({ state: "detached" });
}

/** The promo tile and store logo are drawn by hand in store/, so they're copied, not screenshotted. */
function copyStoreArt(): void {
	for (const name of storeArt) {
		copyFileSync(new URL(`../store/${name}`, import.meta.url), join(outputDir, name));
		console.log(`Copied store/${name}`);
	}
}

async function main(): Promise<void> {
	mkdirSync(outputDir, { recursive: true });
	// Real crests, loaded from the internet, so the screenshots look like the real thing.
	const extension = await launchExtension({ viewport, background: "prism" });

	try {
		const page = await openNewTab(extension);

		await shoot(page, "01-new-tab-light.png");

		await openDialog(page, /Match details for/, "match-stats");
		await shoot(page, "02-match-details.png");
		await closeDialog(page);

		await page.emulateMedia({ colorScheme: "dark" });
		await shoot(page, "03-new-tab-dark.png");

		await openDialog(page, /Match preview for/, "match-table");
		await shoot(page, "04-match-preview-dark.png");
		await closeDialog(page);

		await page.emulateMedia({ colorScheme: "light" });
		await page.goto(`chrome-extension://${extension.id}/options.html`);
		await page.getByRole("heading", { name: "New tab settings" }).waitFor();
		await shoot(page, "05-options.png");
	} finally {
		await extension.close();
	}
	copyStoreArt();

	const { problems } = extension;
	if (problems.length > 0) {
		console.warn(`The extension logged ${problems.length} error(s) while the screenshots were taken:`);
		for (const problem of problems) {
			console.warn(`- ${problem}`);
		}
	}
}

await main();
