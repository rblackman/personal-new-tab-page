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
	/** Name of an icon in public/icon, without the extension. */
	icon: z.string(),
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

/** Settings live in sync storage as pretty-printed JSON, so they follow the user between browsers. */
export const settingsKey = "jsonData";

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

export function stringifySettings(settings: Settings): string {
	return JSON.stringify(settings, null, "\t");
}

export async function loadSettingsText(): Promise<string> {
	const stored = await browser.storage.sync.get(settingsKey);
	const raw = stored[settingsKey];
	return typeof raw === "string" ? raw : "";
}

export async function saveSettings(settings: Settings): Promise<void> {
	await browser.storage.sync.set({ [settingsKey]: stringifySettings(settings) });
}
