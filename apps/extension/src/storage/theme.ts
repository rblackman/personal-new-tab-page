import { browser } from "wxt/browser";

/** "system" follows the browser's light or dark setting; the others override it. */
export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

export const themeNames: Record<Theme, string> = {
	system: "Match system",
	light: "Light",
	dark: "Dark",
};

/** In sync storage, so the choice follows the user between browsers. */
export const themeKey = "theme";

/**
 * A copy in this page's localStorage, read before anything renders so a page opened in the
 * overridden theme doesn't flash the system one while sync storage answers.
 */
const cacheKey = "theme";

/** Reads what's stored, never throwing. Anything unknown means "system". */
export function parseTheme(raw: unknown): Theme {
	return themes.find((theme) => theme === raw) ?? "system";
}

/**
 * Shows a page in a theme. global.css sets color-scheme from data-theme, and every color is a
 * light-dark() pair, so this one attribute switches the whole page.
 */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
	if (theme === "system") {
		delete root.dataset.theme;
	} else {
		root.dataset.theme = theme;
	}
}

function readCache(): Theme {
	try {
		return parseTheme(localStorage.getItem(cacheKey));
	} catch {
		return "system";
	}
}

function writeCache(theme: Theme): void {
	try {
		localStorage.setItem(cacheKey, theme);
	} catch {
		// Without localStorage the page can flash the system theme on load; nothing else changes.
	}
}

export async function loadTheme(): Promise<Theme> {
	const stored = await browser.storage.sync.get(themeKey);
	return parseTheme(stored[themeKey]);
}

export async function saveTheme(theme: Theme): Promise<void> {
	await browser.storage.sync.set({ [themeKey]: theme });
	writeCache(theme);
}

/**
 * Applies the saved theme now from the cache, then from sync storage, and again whenever it's
 * saved in another tab or browser. Call once, before the page renders.
 */
export function startTheme(): void {
	applyTheme(readCache());
	loadTheme()
		.then((theme) => {
			applyTheme(theme);
			writeCache(theme);
		})
		.catch((error: unknown) => {
			console.warn("Couldn't read the theme", error);
		});
	browser.storage.onChanged.addListener((changes, areaName) => {
		const change = changes[themeKey];
		if (areaName === "sync" && change !== undefined) {
			const theme = parseTheme(change.newValue);
			applyTheme(theme);
			writeCache(theme);
		}
	});
}
