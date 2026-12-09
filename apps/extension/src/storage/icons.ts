import { browser } from "wxt/browser";
import { z } from "zod";
import { iconIdFor, pruneIcons, readIcons, withAddressIds } from "../icons/iconIds";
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

const iconDataUrlPrefix = "data:image/png;base64,";
const iconDataUrlSchema = z.string().startsWith(iconDataUrlPrefix);
export const iconsSchema = z.record(z.string(), iconDataUrlSchema);
export type Icons = z.infer<typeof iconsSchema>;

/** Reads the stored icons, skipping any entry that isn't a PNG data URL (see readIcons). */
export function parseIcons(raw: unknown): Icons {
	return readIcons(raw);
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

/** Set once this browser's icons have been moved off the old random ids. */
const iconIdsMovedKey = "linkIconIdsMoved";

/**
 * Runs withAddressIds on what's stored, once per browser. Only versions before 1.0.1 stored icons
 * under random ids, so after one run there's nothing left to move. Running it again would read the
 * synced settings' `icon` ids, which can name another address's icon once a link's address was
 * edited on another computer, and copy that icon onto the wrong link.
 */
export async function migrateIconIds(settings: Settings): Promise<void> {
	await withIconsLock(async () => {
		const stored = await browser.storage.local.get(iconIdsMovedKey);
		if (stored[iconIdsMovedKey] === true) {
			return;
		}
		const next = withAddressIds(await loadIcons(), settings);
		if (next) {
			await writeIcons(next);
		}
		await browser.storage.local.set({ [iconIdsMovedKey]: true });
	});
}

/**
 * Stores an icon for an address unless this browser has one for it already, which may be an
 * upload, so it's kept. The settings aren't touched: an icon belongs to this browser only.
 */
export async function storeIconIfMissing(href: string, dataUrl: string): Promise<void> {
	await withIconsLock(async () => {
		const icons = await loadIcons();
		const id = iconIdFor(href);
		if (!icons[id]) {
			await writeIcons({ ...icons, [id]: dataUrl });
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
