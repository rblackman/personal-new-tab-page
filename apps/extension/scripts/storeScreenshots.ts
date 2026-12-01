// Takes the Chrome Web Store and Edge Add-ons screenshots, promo tile and store logo with Playwright.
// Run by .github/workflows/store-assets.yml, which also shows the setup it needs:
//   1. The API running locally on its sample data, so no upstream quota is spent.
//   2. The extension built with WXT_API_ORIGIN=https://api.screenshots.invalid, a host that can't
//      resolve. Every call to it is answered here from the local API, so nothing reaches production.
//   3. Playwright's Chromium installed.
// Writes the PNGs to .output/store-assets.
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, chromium, type Page, type Worker } from "playwright";

/** The stores take 1280x800 screenshots; Chrome allows 5, Edge 10. */
const viewport = { width: 1280, height: 800 };

/** Must match the WXT_API_ORIGIN the extension was built with. */
const fakeApiOrigin = process.env.SCREENSHOT_API_ORIGIN ?? "https://api.screenshots.invalid";
/** The local API serving sample data. */
const sampleApi = process.env.SAMPLE_API_URL ?? "http://localhost:3000";
/** The API_KEY the local API was started with. */
const sampleApiKey = process.env.SAMPLE_API_KEY ?? "";

/** The API's sample files pretend it's this moment (apps/api/lib/request.ts sampleNow). */
const sampleNow = Date.parse("2023-11-01T12:00:00Z");
const dayMs = 24 * 60 * 60_000;
/** Moves the sample dates to around today by whole days, so kickoff times stay as they were. */
const shiftMs = Math.floor((Date.now() - sampleNow) / dayMs) * dayMs;

const extensionDir = new URL("../.output/chrome-mv3/", import.meta.url).pathname;
const outputDir = new URL("../.output/store-assets/", import.meta.url).pathname;
const logo = readFileSync(new URL("../public/logo-512.png", import.meta.url)).toString("base64");

// Storage keys, from src/storage. Repeated here because matchData.ts can't load in plain Node.
const matchDataKey = "spursData";
const matchDataErrorKey = "spursError";
const settingsKey = "jsonData";
const iconsKey = "linkIcons";
const hiddenBackgroundsKey = "hiddenBackgrounds";
/** The one background left on, so every run looks the same. */
const background = "prism";
const allBackgrounds = ["og", "clock", "dots", "prism", "rainbow", "scales", "cheese", "triangle"];

/** Made-up links, with an icon color each. Hrefs never show in the screenshots. */
const linkLists = [
	{
		title: "Daily",
		links: [
			{ text: "Mail", color: "#2563eb" },
			{ text: "Calendar", color: "#0d9488" },
			{ text: "News", color: "#b91c1c" },
			{ text: "Weather", color: "#0284c7" },
			{ text: "Maps", color: "#15803d" },
			{ text: "Music", color: "#7c3aed" },
		],
	},
	{
		title: "Projects",
		links: [
			{ text: "Code", color: "#1f2937", subLinks: ["Issues", "Pull requests"] },
			{ text: "Docs", color: "#1d4ed8" },
			{ text: "Recipes", color: "#c2410c" },
			{ text: "Garden", color: "#4d7c0f" },
			{ text: "Photos", color: "#be185d" },
			{ text: "Budget", color: "#0f766e" },
		],
	},
];

const dateKeys = new Set(["date", "timestamp", "refreshAfter"]);

/**
 * The sample files are from 2023 and name crest hosts like media-4.api-sports.io that no longer
 * resolve. Live responses use media.api-sports.io.
 */
const oldCrestHost = /^https:\/\/media-\d+\.api-sports\.io\//;

/**
 * Makes a sample response look current: shifts every date by shiftMs, pushes refreshAfter well into
 * the future and points crests at the live host.
 */
function shiftDates(value: unknown, key = ""): unknown {
	if (typeof value === "string" && key === "logo") {
		return value.replace(oldCrestHost, "https://media.api-sports.io/");
	}
	if (typeof value === "string" && dateKeys.has(key)) {
		if (key === "refreshAfter") {
			return new Date(Date.now() + 6 * 60 * 60_000).toISOString();
		}
		const time = Date.parse(value);
		return Number.isNaN(time) ? value : new Date(time + shiftMs).toISOString();
	}
	if (Array.isArray(value)) {
		return value.map((item) => shiftDates(item));
	}
	if (value !== null && typeof value === "object") {
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, k)]));
	}
	return value;
}

async function sampleResponse(path: string): Promise<{ status: number; body: unknown }> {
	const response = await fetch(`${sampleApi}${path}`, { headers: { "X-ApiKey": sampleApiKey } });
	const body: unknown = await response.json();
	return { status: response.status, body: response.ok ? shiftDates(body) : body };
}

/** Answers the extension's API calls, from its pages and its service worker, from the local API. */
async function routeApi(context: BrowserContext): Promise<void> {
	await context.route(`${fakeApiOrigin}/**`, async (route) => {
		const url = new URL(route.request().url());
		const { status, body } = await sampleResponse(url.pathname);
		await route.fulfill({ status, json: body });
	});
}

interface StorageArea {
	get(keys: string[]): Promise<Record<string, unknown>>;
	set(items: Record<string, unknown>): Promise<void>;
	remove(keys: string[]): Promise<void>;
}

interface ExtensionGlobals {
	chrome: { storage: { local: StorageArea; sync: StorageArea } };
}

interface Seed {
	matchData: unknown;
	settings: string;
	hiddenBackgrounds: string[];
	icons: { id: string; letter: string; color: string }[];
	keys: { matchData: string; matchDataError: string; settings: string; icons: string; hiddenBackgrounds: string };
}

/** Waits for the service worker's first update to finish, whether it worked or not. */
async function waitForFirstUpdate(worker: Worker): Promise<void> {
	const deadline = Date.now() + 15_000;
	while (Date.now() < deadline) {
		const settled = await worker.evaluate(
			async (keys) => {
				const { chrome } = globalThis as unknown as ExtensionGlobals;
				const stored = await chrome.storage.local.get(keys);
				return keys.some((key) => stored[key] !== undefined);
			},
			[matchDataKey, matchDataErrorKey],
		);
		if (settled) {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	console.warn("The extension's first update didn't finish in 15 seconds; seeding anyway.");
}

/** Saves fresh match data, links, icons and the background choice, as a set-up browser would have. */
async function seedStorage(worker: Worker): Promise<void> {
	const { body: matchData, status } = await sampleResponse("/api/fixtures");
	if (status !== 200) {
		throw new Error(`The local API answered ${status} for /api/fixtures: ${JSON.stringify(matchData)}`);
	}

	const icons: Seed["icons"] = [];
	const settings = linkLists.map((list) => ({
		title: list.title,
		links: list.links.map((link) => {
			const slug = link.text.toLowerCase();
			icons.push({ id: `sample-${slug}`, letter: link.text.charAt(0), color: link.color });
			return {
				text: link.text,
				href: `https://example.com/${slug}`,
				icon: `sample-${slug}`,
				...("subLinks" in link
					? {
							subLinks: link.subLinks.map((text) => ({
								text,
								href: `https://example.com/${slug}/${text.toLowerCase().replaceAll(" ", "-")}`,
							})),
						}
					: {}),
			};
		}),
	}));

	const seed: Seed = {
		matchData: { ...(matchData as object), updated: new Date().toISOString() },
		settings: JSON.stringify(settings),
		hiddenBackgrounds: allBackgrounds.filter((id) => id !== background),
		icons,
		keys: {
			matchData: matchDataKey,
			matchDataError: matchDataErrorKey,
			settings: settingsKey,
			icons: iconsKey,
			hiddenBackgrounds: hiddenBackgroundsKey,
		},
	};

	await worker.evaluate(async ({ matchData, settings, hiddenBackgrounds, icons, keys }: Seed) => {
		const { chrome } = globalThis as unknown as ExtensionGlobals;

		// 64 px PNG icons, the size the options page stores.
		const iconData: Record<string, string> = {};
		for (const icon of icons) {
			const canvas = new OffscreenCanvas(64, 64);
			const context = canvas.getContext("2d");
			if (!context) {
				throw new Error("No 2D canvas in the service worker");
			}
			context.fillStyle = icon.color;
			context.beginPath();
			context.roundRect(0, 0, 64, 64, 14);
			context.fill();
			context.fillStyle = "#ffffff";
			context.font = "600 36px system-ui, sans-serif";
			context.textAlign = "center";
			context.textBaseline = "middle";
			context.fillText(icon.letter, 32, 34);
			const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
			let binary = "";
			for (const byte of bytes) {
				binary += String.fromCharCode(byte);
			}
			iconData[icon.id] = `data:image/png;base64,${btoa(binary)}`;
		}

		await chrome.storage.sync.set({ [keys.settings]: settings, [keys.hiddenBackgrounds]: hiddenBackgrounds });
		await chrome.storage.local.set({ [keys.matchData]: matchData, [keys.icons]: iconData });
		await chrome.storage.local.remove([keys.matchDataError]);
	}, seed);
}

/** Waits until fonts, crests and every skeleton have loaded. */
async function settle(page: Page): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all(
			[...document.images]
				.filter((image) => !image.complete)
				.map((image) => new Promise((resolve) => image.addEventListener("load", resolve, { once: true }))),
		);
	});
	// Lets transitions and the dialog's open animation finish.
	await page.waitForTimeout(500);
}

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

/** Store art that isn't a screenshot: Chrome's small promo tile and Edge's 300 px logo. */
async function shootStoreArt(context: BrowserContext): Promise<void> {
	const page = await context.newPage();
	await page.setViewportSize({ width: 440, height: 280 });
	await page.setContent(`<!doctype html>
		<html><body style="margin:0;width:440px;height:280px;display:flex;align-items:center;gap:24px;
			padding:0 32px;box-sizing:border-box;background:#132257;color:#fff;font-family:system-ui,sans-serif">
			<img src="data:image/png;base64,${logo}" width="128" height="128" alt="">
			<div>
				<div style="font-size:30px;font-weight:700;line-height:1.15">Spurs New Tab Page</div>
				<div style="font-size:17px;margin-top:10px;opacity:.9">The table, results and fixtures on every new tab</div>
			</div>
		</body></html>`);
	await page.screenshot({ path: join(outputDir, "promo-tile-440x280.png") });
	console.log("Wrote .output/store-assets/promo-tile-440x280.png");

	await page.setViewportSize({ width: 300, height: 300 });
	await page.setContent(`<!doctype html>
		<html><body style="margin:0;background:transparent">
			<img src="data:image/png;base64,${logo}" width="300" height="300" alt="" style="display:block">
		</body></html>`);
	await page.screenshot({ path: join(outputDir, "store-logo-300.png"), omitBackground: true });
	console.log("Wrote .output/store-assets/store-logo-300.png");
	await page.close();
}

async function main(): Promise<void> {
	mkdirSync(outputDir, { recursive: true });
	const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "store-shots-")), {
		// Chromium's new headless mode, which can load extensions.
		channel: "chromium",
		headless: true,
		viewport,
		deviceScaleFactor: 1,
		locale: "en-US",
		timezoneId: "America/New_York",
		colorScheme: "light",
		args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
	});

	// Store reviewers open the extension's errors page, so report anything the pages log.
	const problems: string[] = [];
	context.on("console", (message) => {
		if (message.type() === "error") {
			problems.push(message.text());
		}
	});
	context.on("weberror", (error) => {
		problems.push(error.error().message);
	});
	// Console errors for failed loads don't say what failed, so name the request too.
	context.on("requestfailed", (request) => {
		problems.push(`${request.failure()?.errorText ?? "Failed"}: ${request.url()}`);
	});

	try {
		await routeApi(context);
		const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
		const extensionId = new URL(worker.url()).host;
		await waitForFirstUpdate(worker);
		await seedStorage(worker);

		const page = await context.newPage();
		await page.goto(`chrome-extension://${extensionId}/newtab.html`);
		await page
			.getByRole("button", { name: /Match details for/ })
			.first()
			.waitFor();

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
		await page.goto(`chrome-extension://${extensionId}/options.html`);
		await page.getByRole("heading", { name: "New tab settings" }).waitFor();
		await shoot(page, "05-options.png");

		await shootStoreArt(context);
	} finally {
		await context.close();
	}

	if (problems.length > 0) {
		console.warn(`The extension logged ${problems.length} error(s) while the screenshots were taken:`);
		for (const problem of problems) {
			console.warn(`- ${problem}`);
		}
	}
}

await main();
