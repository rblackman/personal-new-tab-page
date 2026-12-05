import { browser } from "wxt/browser";
import { z } from "zod";
import { pruneIcons, withAddressIds } from "../icons/iconIds";
import { type Settings, saveSettings } from "./settings";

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

/**
 * Every change to the stored icons runs under this lock, which every extension page and the
 * background worker share, so two changes at once can't drop each other's icons.
 */
function withIconsLock<T>(work: () => Promise<T>): Promise<T> {
	return navigator.locks.request(iconsKey, work);
}

async function writeIcons(icons: Icons): Promise<void> {
	await browser.storage.local.set({ [iconsKey]: icons });
}

/** Runs withAddressIds on what's stored. Safe to run at every start: it writes only when it copies. */
export async function migrateIconIds(settings: Settings): Promise<void> {
	await withIconsLock(async () => {
		const next = withAddressIds(await loadIcons(), settings);
		if (next) {
			await writeIcons(next);
		}
	});
}

/**
 * Saves link settings and the icons they use as one step under the icons lock, so no other page's
 * save lands in between. `change` gets the stored icons and returns the icons to store and the
 * settings to save, or undefined to save nothing. The icons are written first, so the settings
 * never point at an icon that isn't there yet; then icons those settings don't use are dropped.
 * Returns what's stored afterward, or undefined when nothing was saved.
 */
export async function saveSettingsWithIcons(
	change: (icons: Icons) => Promise<{ icons: Icons; settings: Settings } | undefined>,
): Promise<Icons | undefined> {
	return withIconsLock(async () => {
		const next = await change(await loadIcons());
		if (!next) {
			return undefined;
		}
		await writeIcons(next.icons);
		await saveSettings(next.settings);
		const kept = pruneIcons(next.icons, next.settings);
		await writeIcons(kept);
		return kept;
	});
}
