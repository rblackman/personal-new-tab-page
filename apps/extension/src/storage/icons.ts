import { browser } from "wxt/browser";
import { z } from "zod";
import { encodeForSync } from "../icons/encodeForSync";
import { iconIdFor, isIconDataUrl, pruneIcons, readIcons } from "../icons/iconIds";
import {
	iconChanges,
	isSyncedIcon,
	planSyncedIcons,
	readSyncedIcons,
	settleSavedIcons,
	syncedIconId,
	syncedIconKey,
	webpIconPrefix,
	withSyncedIcons,
} from "../icons/syncedIcons";
import { loadStoredSettings, parseSettings, type Settings, saveSettings } from "./settings";

/**
 * Link icons, keyed by an id that comes from the link's address (see icons/iconIds.ts). Each
 * browser keeps the icons it shows in local storage. Each one is a 64 px image data URL: a PNG made
 * by icons/normalizeIcon.ts, whether found on the site or uploaded, or the WebP copy of one that
 * another computer shared.
 *
 * Icons are also shared through sync storage, one item each (see icons/syncedIcons.ts), so another
 * computer shows them without finding them again. A shared icon wins over this browser's own: the
 * background worker copies shared icons into local storage as they arrive, and drops an icon here
 * when another computer removes it. Only a save that changed an icon writes the shared copy, and
 * nothing here writes the synced links, so a computer that hasn't changed an icon can't change what
 * another one shows. Icons that don't fit the sync budget stay on the computer that has them.
 */
export const iconsKey = "linkIcons";

/** Set in local storage once this browser has shared the icons it had before icons synced. */
const sharedOnceKey = "linkIconsShared";

export const iconsSchema = z.record(z.string(), z.string().refine(isIconDataUrl));
export type Icons = z.infer<typeof iconsSchema>;

/** Reads the stored icons, skipping any entry that isn't an image data URL (see readIcons). */
export function parseIcons(raw: unknown): Icons {
	return readIcons(raw);
}

export async function loadIcons(): Promise<Icons> {
	const stored = await browser.storage.local.get(iconsKey);
	return parseIcons(stored[iconsKey]);
}

/** The icons shared through sync storage, by address id. */
export async function loadSyncedIcons(): Promise<Icons> {
	return readSyncedIcons(await browser.storage.sync.get(null));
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

/** The ids the links use, or undefined when the stored links can't be read. */
function usedIds(settings: Settings | undefined): Set<string> | undefined {
	return settings && new Set(settings.flatMap((column) => column.links).map((link) => iconIdFor(link.href)));
}

/** What a save changed, from the page that made it. */
export interface SavedChange {
	/** Ids whose icon the save meant to set; only these are shared (see settleSavedIcons). */
	intended: Iterable<string>;
	/** Ids whose icon was removed on purpose, which come out of sync storage too. */
	removed?: Iterable<string>;
}

interface ShareOptions extends SavedChange {
	/** The links the icons belong to, or undefined when they can't be read; only their icons go up. */
	settings: Settings | undefined;
	/** Also take shared icons these links don't use out of sync storage. */
	prune?: boolean;
	/** Share only icons nobody has shared yet, and take nothing out. */
	seed?: boolean;
}

/**
 * Writes this browser's icons for a save, then shares it: icons the save meant to set go to sync
 * storage as WebP copies, which this browser keeps too so every computer shows the same image, and
 * icons removed on purpose come out of it. Local storage is written first, so a failure to share
 * leaves the icons here. Returns what's stored afterward and whether sharing worked. Runs under the
 * icons lock.
 */
async function writeAndShare(
	before: Icons,
	after: Icons,
	{ intended, removed = [], settings, prune = false, seed = false }: ShareOptions,
): Promise<{ icons: Icons; shared: boolean }> {
	let synced: Icons;
	try {
		synced = await loadSyncedIcons();
	} catch (error) {
		console.warn("Couldn't read the icons your other computers shared", error);
		await writeIcons(after);
		return { icons: after, shared: false };
	}
	const settled = settleSavedIcons({ before, after, intended, synced, seed });
	const used = usedIds(settings);
	const encoded: Icons = {};
	for (const id of settled.share) {
		const src = settled.icons[id];
		if (src !== undefined && (used === undefined || used.size === 0 || used.has(id))) {
			// An icon that can't be redrawn goes as it is; the plan leaves out one that's too large.
			encoded[id] = (await encodeForSync(src)) ?? src;
		}
	}
	// Read again, since another computer may have shared an icon while these were redrawn.
	let latest: Icons;
	try {
		latest = await loadSyncedIcons();
	} catch (error) {
		console.warn("Couldn't read the icons your other computers shared", error);
		await writeIcons(settled.icons);
		return { icons: settled.icons, shared: false };
	}
	const icons = { ...settled.icons };
	const uploads: Icons = {};
	for (const [id, src] of Object.entries(encoded)) {
		const shared = latest[id];
		if (seed && shared !== undefined) {
			icons[id] = shared;
		} else {
			uploads[id] = src;
		}
	}
	const gone = [...removed].filter((id) => icons[id] === undefined);
	const plan = planSyncedIcons({
		synced: latest,
		uploads,
		removed: seed ? [] : gone,
		used: prune && !seed ? used : undefined,
	});
	const kept = { ...icons, ...plan.set };
	await writeIcons(kept);
	try {
		if (plan.remove.length > 0) {
			await browser.storage.sync.remove(plan.remove.map(syncedIconKey));
		}
		if (Object.keys(plan.set).length > 0) {
			await browser.storage.sync.set(
				Object.fromEntries(Object.entries(plan.set).map(([id, src]) => [syncedIconKey(id), src])),
			);
		}
		return { icons: kept, shared: true };
	} catch (error) {
		console.warn("Couldn't share link icons with your other computers", error);
		return { icons: kept, shared: false };
	}
}

/** Whether these links name at least one address, so pruning against them is safe. */
function hasLinks(settings: Settings): boolean {
	return settings.some((column) => column.links.length > 0);
}

/** The links as stored now, or undefined when they can't be read. */
async function latestSettings(): Promise<Settings | undefined> {
	try {
		const latest = parseSettings(await loadStoredSettings());
		return latest.ok ? latest.settings : undefined;
	} catch (error) {
		console.warn("Couldn't read the synced links", error);
		return undefined;
	}
}

/**
 * Stores an icon for an address unless this browser or sync storage has one for it already, which
 * may be an upload, so it's kept. The links aren't touched.
 */
export async function storeIconIfMissing(href: string, dataUrl: string): Promise<void> {
	await withIconsLock(async () => {
		const icons = await loadIcons();
		const id = iconIdFor(href);
		if (!icons[id]) {
			// Seeding, so an icon another computer shared that hasn't been copied in yet wins.
			await writeAndShare(
				icons,
				{ ...icons, [id]: dataUrl },
				{ intended: [id], settings: await latestSettings(), seed: true },
			);
		}
	});
}

/**
 * Saves icons without touching the synced links, for a save that changed only icons. `change` gets
 * the stored icons and the links as stored now, which another computer may have changed since the
 * page loaded, and returns the icons to store. `saved` names the icons the page found, uploaded
 * or moved, which are shared, and the ones it removed, which come out of sync storage. Icons those
 * links don't use are dropped here, unless the stored links can't be read or name no address yet,
 * as on a computer they haven't synced to; their shared copies stay, since the links may only be
 * late arriving. Returns what's stored afterward.
 */
export async function saveIconsOnly(
	change: (icons: Icons, settings: Settings) => Icons,
	saved: SavedChange,
): Promise<Icons> {
	return withIconsLock(async () => {
		const latest = parseSettings(await loadStoredSettings());
		const before = await loadIcons();
		const next = change(before, latest.settings);
		const prune = latest.ok && hasLinks(latest.settings);
		const kept = prune ? pruneIcons(next, latest.settings) : next;
		const result = await writeAndShare(before, kept, {
			...saved,
			settings: latest.ok ? latest.settings : undefined,
		});
		return result.icons;
	});
}

/**
 * Saves link settings and the icons they use as one step under the icons lock, so no other page's
 * save lands in between. `change` gets the stored icons and returns the icons to store and the
 * settings to save, or undefined to save nothing; `saved` is as for saveIconsOnly. The icons are
 * written first, so the settings never point at an icon that isn't there yet; then icons those
 * settings don't use are dropped, here and in sync storage, and the changes are shared. Returns
 * what's stored afterward, or undefined when nothing was saved.
 */
export async function saveSettingsWithIcons(
	change: (icons: Icons) => Promise<{ icons: Icons; settings: Settings } | undefined>,
	saved: SavedChange,
): Promise<Icons | undefined> {
	return withIconsLock(async () => {
		const before = await loadIcons();
		const next = await change(before);
		if (!next) {
			return undefined;
		}
		await writeIcons(next.icons);
		await saveSettings(next.settings);
		const result = await writeAndShare(before, pruneIcons(next.icons, next.settings), {
			...saved,
			settings: next.settings,
			prune: true,
		});
		return result.icons;
	});
}

/**
 * Applies shared icons that changed in sync storage to this browser's icons, for the background
 * worker. `changes` holds each changed sync item's new and old values. A shared icon replaces this
 * browser's icon for the address. A removed one drops this browser's icon when it's the copy that
 * was removed or any other shared (WebP) copy, so an icon drawn here that didn't fit the sync
 * budget stays. A change
 * that sync storage no longer holds by the time the lock is free is skipped, since a save here
 * replaced it meanwhile. Anything unusable is ignored, so this browser keeps what it has.
 */
export async function applySyncedIconChanges(
	changes: Record<string, { newValue?: unknown; oldValue?: unknown }>,
): Promise<void> {
	const updates: { id: string; src: string | undefined; old: unknown }[] = [];
	for (const [key, change] of Object.entries(changes)) {
		const id = syncedIconId(key);
		if (id === undefined) {
			continue;
		}
		if (change.newValue === undefined) {
			updates.push({ id, src: undefined, old: change.oldValue });
		} else if (isSyncedIcon(id, change.newValue)) {
			updates.push({ id, src: change.newValue, old: change.oldValue });
		}
	}
	if (updates.length === 0) {
		return;
	}
	await withIconsLock(async () => {
		const [icons, current] = await Promise.all([
			loadIcons(),
			browser.storage.sync.get(updates.map(({ id }) => syncedIconKey(id))),
		]);
		const next = { ...icons };
		for (const { id, src, old } of updates) {
			if (current[syncedIconKey(id)] !== src) {
				continue;
			}
			if (src !== undefined) {
				next[id] = src;
			} else if (next[id] !== undefined && (next[id] === old || next[id].startsWith(webpIconPrefix))) {
				// A WebP icon only ever came from sync storage, so it goes too, even when a later copy
				// of it was skipped as superseded; an icon drawn here (a PNG) stays unless it's the copy
				// that was removed.
				delete next[id];
			}
		}
		const { changed, removed } = iconChanges(icons, next);
		if (changed.length > 0 || removed.length > 0) {
			await writeIcons(next);
		}
	});
}

/**
 * Brings this browser's icons in line with sync storage, for the background worker when the
 * browser starts or the extension updates: shared icons replace this browser's own, in case one
 * arrived while the worker wasn't listening. Icons sync storage doesn't have stay.
 *
 * The first time it runs on a browser, it also shares the icons this browser had before icons
 * synced, for addresses no other computer has shared yet. That happens once only, because doing it
 * again would put back icons another computer removed while this one was off. It waits until the
 * links have synced in and can be read, so it knows which icons they use.
 */
export async function catchUpSyncedIcons(): Promise<void> {
	await withIconsLock(async () => {
		const [icons, synced, settings, flags] = await Promise.all([
			loadIcons(),
			loadSyncedIcons(),
			latestSettings(),
			browser.storage.local.get(sharedOnceKey),
		]);
		const pulled = withSyncedIcons(icons, synced);
		const used = usedIds(settings);
		if (flags[sharedOnceKey] === true || used === undefined || used.size === 0) {
			const { changed } = iconChanges(icons, pulled);
			if (changed.length > 0) {
				await writeIcons(pulled);
			}
			return;
		}
		// Shares what only this browser has. Seeding, so an icon another computer shared since the
		// reads above wins rather than being replaced.
		const ownOnly = Object.keys(pulled).filter((id) => synced[id] === undefined && used.has(id));
		const result = await writeAndShare(icons, pulled, { intended: ownOnly, settings, seed: true });
		if (result.shared) {
			await browser.storage.local.set({ [sharedOnceKey]: true });
		}
	});
}
