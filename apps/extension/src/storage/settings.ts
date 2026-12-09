import { browser } from "wxt/browser";
import { z } from "zod";

export const subLinkSchema = z.object({
	text: z.string().min(1),
	href: z.string().min(1),
});
export type SubLink = z.infer<typeof subLinkSchema>;

export const linkSchema = z.object({
	text: z.string().min(1),
	href: z.string().min(1),
	/**
	 * Id of this link's icon in local storage (see storage/icons.ts). Older settings hold the name of
	 * an icon that used to ship with the extension; those no longer match anything and show the
	 * link's first letter until a new icon is found or uploaded.
	 */
	icon: z.string().optional(),
	subLinks: z.array(subLinkSchema).optional(),
});
export type Link = z.infer<typeof linkSchema>;

export const linkListSchema = z.object({
	title: z.string(),
	links: z.array(linkSchema),
});
export type LinkList = z.infer<typeof linkListSchema>;

/** The new tab page shows the first two lists, left and right. */
export const settingsSchema = z.array(linkListSchema);
export type Settings = z.infer<typeof settingsSchema>;

export type SettingsResult =
	| { ok: true; settings: Settings }
	/** What's stored can't be used, so the page falls back to no links and says why. */
	| { ok: false; settings: Settings; problem: string };

/** Settings live in sync storage as JSON text, so they follow the user between browsers. */
export const settingsKey = "jsonData";

/** Chrome and Edge allow one sync item this many bytes, counting its key and its JSON. */
export const syncItemQuotaBytes = 8192;

/** Turns stored or typed JSON into settings, never throwing. Nothing stored yet is not a problem. */
export function parseSettings(raw: unknown): SettingsResult {
	if (raw === undefined || raw === null || raw === "") {
		return { ok: true, settings: [] };
	}
	if (typeof raw !== "string") {
		return { ok: false, settings: [], problem: "Your link settings aren't text." };
	}

	let json: unknown;
	try {
		json = JSON.parse(raw);
	} catch (error) {
		const detail = error instanceof Error ? ` ${error.message}` : "";
		return { ok: false, settings: [], problem: `Your link settings aren't valid JSON.${detail}` };
	}

	const parsed = settingsSchema.safeParse(json);
	if (!parsed.success) {
		return { ok: false, settings: [], problem: z.prettifyError(parsed.error) };
	}
	return { ok: true, settings: parsed.data };
}

/** Compact, because a sync item is capped at 8 KB. */
export function stringifySettings(settings: Settings): string {
	return JSON.stringify(settings);
}

/** Indented, for people to read and edit. */
export function formatSettings(settings: Settings): string {
	return JSON.stringify(settings, null, "\t");
}

/** How much of the sync item quota these settings use, measured the way the browser does. */
export function settingsSyncBytes(settings: Settings): number {
	return new TextEncoder().encode(settingsKey + JSON.stringify(stringifySettings(settings))).length;
}

/**
 * The settings exactly as stored, for parseSettings. Something other than text in storage stays as
 * it is, so it reads as unreadable rather than as no links, which a save would take as leave to
 * drop every icon or write over it.
 */
export async function loadStoredSettings(): Promise<unknown> {
	const stored = await browser.storage.sync.get(settingsKey);
	return stored[settingsKey];
}

/** Stored settings as text to show someone fixing them by hand. */
export function settingsText(raw: unknown): string {
	if (raw === undefined || raw === null) {
		return "";
	}
	if (typeof raw === "string") {
		return raw;
	}
	return JSON.stringify(raw) ?? String(raw);
}

export async function saveSettings(settings: Settings): Promise<void> {
	await browser.storage.sync.set({ [settingsKey]: stringifySettings(settings) });
}
