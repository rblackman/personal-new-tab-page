import type { Icons } from "../storage/icons";
// With its extension, so `node --test` can load it too.
import { isIconDataUrl } from "./iconIds.ts";

/**
 * Link icons shared through `storage.sync`, so a new computer shows them without finding them
 * again. Each icon is its own sync item, `icon.` and its address id (see iconIds.ts), holding a
 * small WebP copy of the icon. The browser limits sync storage to 100 KB in all and 8 KB an item,
 * so icons get a budget that leaves room for the links. Nothing here touches storage, so it can be
 * tested on its own.
 */

export const syncedIconKeyPrefix = "icon.";

/** What a shared copy starts with; see icons/encodeForSync.ts. */
export const webpIconPrefix = "data:image/webp;base64,";

/**
 * Room for icons in sync storage, counted the way the browser does. With the links (at most 8 KB)
 * and the theme, background and search settings, it stays well under the 100 KB the browser allows.
 * A 64 px WebP icon takes about 1 to 2 KB, so this holds 40 to 80 of them.
 */
export const syncedIconsBudgetBytes = 80 * 1024;

/** A larger copy isn't shared. Real icons take about 2 KB at most; the browser's item cap is 8 KB. */
export const syncedIconMaxBytes = 4096;

const iconIdPattern = /^[0-9a-f]{8}$/;

export function syncedIconKey(id: string): string {
	return syncedIconKeyPrefix + id;
}

/** The address id a sync key holds an icon for, or undefined for any other key. */
export function syncedIconId(key: string): string | undefined {
	if (!key.startsWith(syncedIconKeyPrefix)) {
		return undefined;
	}
	const id = key.slice(syncedIconKeyPrefix.length);
	return iconIdPattern.test(id) ? id : undefined;
}

/** What one shared icon counts against the sync quota: its key plus its value as JSON. */
export function syncedIconBytes(id: string, dataUrl: string): number {
	return new TextEncoder().encode(syncedIconKey(id) + JSON.stringify(dataUrl)).length;
}

/** A shared icon this extension would use: an image data URL small enough to have been shared. */
export function isSyncedIcon(id: string, value: unknown): value is string {
	return isIconDataUrl(value) && syncedIconBytes(id, value) <= syncedIconMaxBytes;
}

/** The shared icons among everything in sync storage, skipping other items and anything unusable. */
export function readSyncedIcons(items: Record<string, unknown>): Icons {
	const icons: Icons = {};
	for (const [key, value] of Object.entries(items)) {
		const id = syncedIconId(key);
		if (id !== undefined && isSyncedIcon(id, value)) {
			icons[id] = value;
		}
	}
	return icons;
}

/** How much of the icon budget these shared icons use. */
export function syncedIconsBytes(icons: Icons): number {
	return Object.entries(icons).reduce((total, [id, src]) => total + syncedIconBytes(id, src), 0);
}

export interface SyncedIconsPlan {
	/** Icons to write to sync storage, by id. */
	set: Icons;
	/** Ids whose shared icon to remove. */
	remove: string[];
	/** Ids whose new icon wasn't shared, because it didn't fit; they stay on this computer only. */
	skipped: string[];
}

export interface SyncedIconsChange {
	/** The shared icons as stored now. */
	synced: Icons;
	/** Icons this computer found, uploaded or moved, as the copies to share. */
	uploads: Icons;
	/** Ids whose icon this computer removed. */
	removed: Iterable<string>;
	/**
	 * Ids the links use, from settings this computer just saved or read. Shared icons for other ids
	 * are removed, unless this is undefined or empty: then nothing is pruned, because settings that
	 * haven't synced in yet would otherwise remove every shared icon.
	 */
	used: ReadonlySet<string> | undefined;
}

/**
 * What to change in sync storage after this computer changed its icons. Only icons this computer
 * changed are written, so a save never puts back an icon another computer removed or replaced.
 * New icons go in while they fit the budget; nothing already shared is pushed out to make room. A
 * new icon that doesn't fit takes its address's old shared icon out too, so that old icon doesn't
 * come back over the new one.
 */
export function planSyncedIcons({ synced, uploads, removed, used }: SyncedIconsChange): SyncedIconsPlan {
	const pruneTo = used !== undefined && used.size > 0 ? used : undefined;
	const remove = new Set<string>();
	for (const id of Object.keys(synced)) {
		if (pruneTo && !pruneTo.has(id)) {
			remove.add(id);
		}
	}
	for (const id of removed) {
		if (synced[id] !== undefined) {
			remove.add(id);
		}
	}

	let total = syncedIconsBytes(Object.fromEntries(Object.entries(synced).filter(([id]) => !remove.has(id))));
	const set: Icons = {};
	const skipped: string[] = [];
	for (const [id, src] of Object.entries(uploads)) {
		if (pruneTo && !pruneTo.has(id)) {
			continue;
		}
		if (synced[id] === src) {
			remove.delete(id);
			continue;
		}
		const current = synced[id] !== undefined && !remove.has(id) ? syncedIconBytes(id, synced[id]) : 0;
		const size = syncedIconBytes(id, src);
		if (size > syncedIconMaxBytes || total - current + size > syncedIconsBudgetBytes) {
			skipped.push(id);
			if (synced[id] !== undefined) {
				remove.add(id);
				total -= current;
			}
			continue;
		}
		set[id] = src;
		remove.delete(id);
		total += size - current;
	}
	return { set, remove: [...remove], skipped };
}

/**
 * Whether a changed icon is only an older shared copy, which a page may still hold after another
 * computer replaced it. Icons drawn on this computer are PNGs; WebP icons came from sync storage,
 * so one that differs from what's shared now is out of date and mustn't replace it.
 */
export function isStaleSharedCopy(id: string, src: string, synced: Icons): boolean {
	const current = synced[id];
	return src.startsWith(webpIconPrefix) && current !== undefined && current !== src;
}

/** Ids whose icon differs between two versions of the icons: changed or added, and removed. */
export function iconChanges(before: Icons, after: Icons): { changed: string[]; removed: string[] } {
	return {
		changed: Object.keys(after).filter((id) => after[id] !== before[id]),
		removed: Object.keys(before).filter((id) => after[id] === undefined),
	};
}

export interface SavedIcons {
	/** This browser's icons as stored before the save. */
	before: Icons;
	/** The icons the save would store. */
	after: Icons;
	/** Ids whose icon this save meant to set: found, uploaded or moved here. */
	intended: Iterable<string>;
	/** The shared icons as stored now. */
	synced: Icons;
	/** Share only icons nobody has shared yet, as the first catch-up on a browser does. */
	seed?: boolean;
}

/**
 * What a save stores on this browser and shares. Only icons the save meant to set are shared, so
 * an icon a page still held from when it loaded never goes back out after another computer removed
 * or replaced it: such an icon follows sync storage instead, as does an older shared copy. Icons
 * the save leaves out are removed. Returns the icons to store, the ids to share and the ids removed.
 */
export function settleSavedIcons({ before, after, intended, synced, seed = false }: SavedIcons): {
	icons: Icons;
	share: string[];
	removed: string[];
} {
	const meant = new Set(intended);
	const icons: Icons = {};
	const share: string[] = [];
	for (const [id, src] of Object.entries(after)) {
		const shared = synced[id];
		const stored = before[id];
		if (meant.has(id)) {
			if (shared !== undefined && (seed || isStaleSharedCopy(id, src, synced))) {
				icons[id] = shared;
			} else {
				icons[id] = src;
				share.push(id);
			}
		} else if (stored !== undefined) {
			// Not part of the save, so what's stored stays, even if the page held an older copy.
			icons[id] = stored;
		} else if (shared !== undefined) {
			// Gone from this browser since the page loaded, because it changed elsewhere: follow sync.
			icons[id] = shared;
		}
	}
	const removed = Object.keys(before).filter((id) => icons[id] === undefined);
	return { icons, share, removed };
}

/**
 * The icons with the shared ones put in, which win over this computer's own: an icon changed on
 * one computer then shows on every computer. Icons sync storage doesn't have stay as they are.
 */
export function withSyncedIcons(icons: Icons, synced: Icons): Icons {
	return { ...icons, ...synced };
}
