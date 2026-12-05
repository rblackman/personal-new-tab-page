import { browser } from "wxt/browser";
import { z } from "zod";
import { withAddressIds } from "../icons/iconIds";
import type { Settings } from "./settings";

/**
 * Link icons, keyed by the id a link's `icon` holds. They live in local storage because sync
 * storage caps each item at 8 KB, so they stay on this browser profile. Each one is a 64 px PNG
 * data URL made by icons/normalizeIcon.ts, whether found on the site or uploaded.
 *
 * The settings that hold the ids do sync, so an id has to mean the same thing in every browser:
 * it comes from the link's address (see icons/iconIds.ts). A browser that finds an icon for a site stores
 * it under the id every other browser uses for that site, so a sync from another browser never
 * points the links at icons this one can't have.
 */
export const iconsKey = "linkIcons";

const iconDataUrlSchema = z.string().startsWith("data:image/png;base64,");
export const iconsSchema = z.record(z.string(), iconDataUrlSchema);
export type Icons = z.infer<typeof iconsSchema>;

/** Anything stored that isn't a valid map of PNG data URLs reads as no icons. */
export function parseIcons(raw: unknown): Icons {
	const parsed = iconsSchema.safeParse(raw ?? {});
	return parsed.success ? parsed.data : {};
}

export async function loadIcons(): Promise<Icons> {
	const stored = await browser.storage.local.get(iconsKey);
	return parseIcons(stored[iconsKey]);
}

/** Replaces every stored icon, so icons no link uses any more are dropped. */
export async function saveIcons(icons: Icons): Promise<void> {
	await browser.storage.local.set({ [iconsKey]: icons });
}

/** Runs withAddressIds on what's stored. Safe to run at every start: it writes only when it copies. */
export async function migrateIconIds(settings: Settings): Promise<void> {
	const next = withAddressIds(await loadIcons(), settings);
	if (next) {
		await saveIcons(next);
	}
}
