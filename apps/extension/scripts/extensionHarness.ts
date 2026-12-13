// Loads the built extension in Playwright's Chromium with its API calls answered from the local API on
// its sample data, and fills its storage the way a set-up browser would have it. Shared by the store
// screenshots (storeScreenshots.ts) and the browser checks (browser/*.test.ts).
//
// It needs:
//   1. The API running locally on its sample data (API_KEY set, USE_SAMPLE_DATA=true), so no upstream
//      quota is spent.
//   2. The extension built with WXT_API_ORIGIN=https://api.screenshots.invalid, a host that can't
//      resolve. Every call to it is answered here from the local API, so nothing reaches production.
//   3. Playwright's Chromium installed.
// .github/workflows/store-assets.yml shows the whole setup.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, chromium, type Page, type Worker } from "playwright";
import { iconIdFor } from "../src/icons/iconIds.ts";

/** Must match the WXT_API_ORIGIN the extension was built with. */
export const fakeApiOrigin = process.env.SCREENSHOT_API_ORIGIN ?? "https://api.screenshots.invalid";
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

// Storage keys, from src/storage. Repeated here because those modules import wxt/browser, which
// can't load in plain Node.
export const storageKeys = {
	matchData: "spursData",
	matchDataError: "spursError",
	settings: "jsonData",
	icons: "linkIcons",
	hiddenBackgrounds: "hiddenBackgrounds",
	theme: "theme",
} as const;

/** From src/storage/backgrounds.ts. A test checks the two lists match. */
export const backgroundIds = ["og", "clock", "dots", "prism", "rainbow", "scales", "cheese", "triangle"] as const;
export type BackgroundId = (typeof backgroundIds)[number];

export type Theme = "system" | "light" | "dark";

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
const crestHost = "https://media.api-sports.io/";

/**
 * Makes a sample response look current: shifts every date by shiftMs, pushes refreshAfter well into
 * the future and points crests at the live host.
 */
function shiftDates(value: unknown, key = ""): unknown {
	if (typeof value === "string" && key === "logo") {
		return value.replace(oldCrestHost, crestHost);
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

/** A plain circle, standing in for a club crest so checks don't depend on another site. */
const crestStub = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#132257"/></svg>`;

/** Answers the extension's API calls, from its pages and its service worker, from the local API. */
async function routeApi(context: BrowserContext, stubCrests: boolean): Promise<void> {
	await context.route(`${fakeApiOrigin}/**`, async (route) => {
		const url = new URL(route.request().url());
		const { status, body } = await sampleResponse(url.pathname);
		await route.fulfill({ status, json: body });
	});
	if (stubCrests) {
		await context.route(`${crestHost}**`, (route) =>
			route.fulfill({ status: 200, contentType: "image/svg+xml", body: crestStub }),
		);
	}
}

interface StorageArea {
	get(keys: string[]): Promise<Record<string, unknown>>;
	set(items: Record<string, unknown>): Promise<void>;
	remove(keys: string[]): Promise<void>;
}

/** The parts of the extension's `chrome` global that a page or the service worker is given. */
export interface ExtensionGlobals {
	chrome: { storage: { local: StorageArea; sync: StorageArea } };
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
			[storageKeys.matchData, storageKeys.matchDataError],
		);
		if (settled) {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	console.warn("The extension's first update didn't finish in 15 seconds; seeding anyway.");
}

export interface SeedOptions {
	/** The one background left on, so every run looks the same. */
	background: BackgroundId;
	theme?: Theme | undefined;
}

interface Seed {
	matchData: unknown;
	settings: string;
	hiddenBackgrounds: string[];
	theme: Theme;
	icons: { id: string; letter: string; color: string }[];
	keys: typeof storageKeys;
}

/** Saves fresh match data, links, icons, the background choice and the theme. */
async function seedStorage(worker: Worker, { background, theme = "system" }: SeedOptions): Promise<void> {
	const { body: matchData, status } = await sampleResponse("/api/fixtures");
	if (status !== 200) {
		throw new Error(`The local API answered ${status} for /api/fixtures: ${JSON.stringify(matchData)}`);
	}

	const icons: Seed["icons"] = [];
	const settings = linkLists.map((list) => ({
		title: list.title,
		links: list.links.map((link) => {
			const slug = link.text.toLowerCase();
			const href = `https://example.com/${slug}`;
			// The page looks a link's icon up by an id made from its address, not by the synced `icon`.
			const icon = iconIdFor(href);
			icons.push({ id: icon, letter: link.text.charAt(0), color: link.color });
			return {
				text: link.text,
				href,
				icon,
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
		hiddenBackgrounds: backgroundIds.filter((id) => id !== background),
		theme,
		icons,
		keys: storageKeys,
	};

	await worker.evaluate(async ({ matchData, settings, hiddenBackgrounds, theme, icons, keys }: Seed) => {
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

		await chrome.storage.sync.set({
			[keys.settings]: settings,
			[keys.hiddenBackgrounds]: hiddenBackgrounds,
			[keys.theme]: theme,
		});
		await chrome.storage.local.set({ [keys.matchData]: matchData, [keys.icons]: iconData });
		await chrome.storage.local.remove([keys.matchDataError]);
	}, seed);
}

export interface LaunchOptions extends SeedOptions {
	viewport?: { width: number; height: number } | undefined;
	deviceScaleFactor?: number | undefined;
	colorScheme?: "light" | "dark" | undefined;
	/** Answers crest requests with a stand-in image instead of loading them from the internet. */
	stubCrests?: boolean | undefined;
}

export interface Extension {
	context: BrowserContext;
	worker: Worker;
	id: string;
	/** Console errors, page errors and failed requests from every page and the service worker. */
	problems: string[];
	/** Opens one of the extension's pages, e.g. "newtab.html". */
	open(path: string): Promise<Page>;
	/** Changes sync storage from the service worker, as the options page or another browser would. */
	setSync(items: Record<string, unknown>): Promise<void>;
	close(): Promise<void>;
}

export async function launchExtension(options: LaunchOptions): Promise<Extension> {
	const profileDir = mkdtempSync(join(tmpdir(), "spurs-new-tab-"));
	const context = await chromium.launchPersistentContext(profileDir, {
		// Chromium's new headless mode, which can load extensions.
		channel: "chromium",
		headless: true,
		viewport: options.viewport ?? { width: 1280, height: 800 },
		deviceScaleFactor: options.deviceScaleFactor ?? 1,
		locale: "en-US",
		timezoneId: "America/New_York",
		colorScheme: options.colorScheme ?? "light",
		args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
		timeout: 60_000,
	});
	// node:test has no Playwright Test deadlines, so a wait for something that never shows would hang
	// until CI cancels the job. This makes it fail instead, and the screenshots and uploads still run.
	context.setDefaultTimeout(15_000);
	context.setDefaultNavigationTimeout(30_000);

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

	const close = async () => {
		await context.close();
		rmSync(profileDir, { recursive: true, force: true });
	};

	try {
		await routeApi(context, options.stubCrests ?? false);
		const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
		const id = new URL(worker.url()).host;
		await waitForFirstUpdate(worker);
		await seedStorage(worker, options);

		return {
			context,
			worker,
			id,
			problems,
			async open(path: string) {
				const page = await context.newPage();
				await page.goto(`chrome-extension://${id}/${path}`);
				return page;
			},
			async setSync(items: Record<string, unknown>) {
				await worker.evaluate(async (values) => {
					const { chrome } = globalThis as unknown as ExtensionGlobals;
					await chrome.storage.sync.set(values);
				}, items);
			},
			close,
		};
	} catch (error) {
		await close();
		throw error;
	}
}

/** Waits until fonts, crests and every skeleton have loaded. */
export async function settle(page: Page): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all(
			[...document.images]
				.filter((image) => !image.complete)
				.map(
					(image) =>
						new Promise((resolve) => {
							image.addEventListener("load", resolve, { once: true });
							image.addEventListener("error", resolve, { once: true });
						}),
				),
		);
	});
	// Lets transitions and the dialog's open animation finish.
	await page.waitForTimeout(500);
}

export interface PageOptions {
	viewport?: { width: number; height: number } | undefined;
	colorScheme?: "light" | "dark" | undefined;
}

/** Opens the new tab page, at a window size and color scheme if given, and waits until the match cards are in. */
export async function openNewTab(extension: Extension, { viewport, colorScheme }: PageOptions = {}): Promise<Page> {
	const page = await extension.context.newPage();
	if (viewport) {
		await page.setViewportSize(viewport);
	}
	if (colorScheme) {
		await page.emulateMedia({ colorScheme });
	}
	await page.goto(`chrome-extension://${extension.id}/newtab.html`);
	await page
		.getByRole("button", { name: /Match details for/ })
		.first()
		.waitFor();
	await settle(page);
	return page;
}
