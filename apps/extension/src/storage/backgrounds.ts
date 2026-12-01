import { browser } from "wxt/browser";

/** Every background that ships in public/bg, in the order the options page lists them. */
export const backgroundIds = ["og", "clock", "dots", "prism", "rainbow", "scales", "cheese", "triangle"] as const;
export type BackgroundId = (typeof backgroundIds)[number];

/** Names for the options page. */
export const backgroundNames: Record<BackgroundId, string> = {
	og: "Original",
	clock: "Clock",
	dots: "Dots",
	prism: "Prism",
	rainbow: "Rainbow",
	scales: "Scales",
	cheese: "Cheese",
	triangle: "Triangles",
};

/**
 * The backgrounds switched off, in sync storage so the choice follows the user between browsers.
 * Storing the ones turned off, not the ones on, means a background added later starts out on.
 */
export const hiddenBackgroundsKey = "hiddenBackgrounds";

function isBackgroundId(value: unknown): value is BackgroundId {
	return typeof value === "string" && (backgroundIds as readonly string[]).includes(value);
}

/** Reads what's stored, never throwing. Anything unreadable, or an id no longer shipped, is ignored. */
export function parseHiddenBackgrounds(raw: unknown): BackgroundId[] {
	if (!Array.isArray(raw)) {
		return [];
	}
	return backgroundIds.filter((id) => raw.some((value) => value === id && isBackgroundId(value)));
}

/** The backgrounds still on, in list order. */
export function enabledBackgrounds(hidden: readonly BackgroundId[]): BackgroundId[] {
	return backgroundIds.filter((id) => !hidden.includes(id));
}

/** The backgrounds switched off, given the ones on, in list order. */
export function hiddenFromEnabled(enabled: readonly BackgroundId[]): BackgroundId[] {
	return backgroundIds.filter((id) => !enabled.includes(id));
}

/** One of the backgrounds still on, at random, or "none" for a plain page when all are off. */
export function pickBackground(
	hidden: readonly BackgroundId[],
	random: () => number = Math.random,
): BackgroundId | "none" {
	const enabled = enabledBackgrounds(hidden);
	return enabled[Math.floor(random() * enabled.length)] ?? "none";
}

export async function loadHiddenBackgrounds(): Promise<BackgroundId[]> {
	const stored = await browser.storage.sync.get(hiddenBackgroundsKey);
	return parseHiddenBackgrounds(stored[hiddenBackgroundsKey]);
}

export async function saveHiddenBackgrounds(hidden: readonly BackgroundId[]): Promise<void> {
	await browser.storage.sync.set({ [hiddenBackgroundsKey]: [...hidden] });
}
