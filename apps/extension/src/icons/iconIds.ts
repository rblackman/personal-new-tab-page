import type { Icons } from "../storage/icons";
import type { Settings } from "../storage/settings";

/**
 * Which stored icon a link shows. Ids come from the link's address, so every browser that shares
 * the synced settings stores a site's icon under the same id. Nothing here touches storage, so it
 * can be tested on its own.
 */

/** What every stored icon starts with; see storage/icons.ts. Kept here so tests run without it. */
const pngDataUrlPrefix = "data:image/png;base64,";

/**
 * The stored icons, skipping any entry that isn't a PNG data URL. One bad entry used to make the
 * whole map read as empty, and the next save then wrote that empty map back over every icon.
 */
export function readIcons(raw: unknown): Icons {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
		return {};
	}
	return Object.fromEntries(
		Object.entries(raw).filter(
			(entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].startsWith(pngDataUrlPrefix),
		),
	);
}

/** The address as the browser writes it, so case and default parts don't change the id. */
function canonicalHref(href: string): string {
	const value = href.trim();
	try {
		return new URL(value).href;
	} catch {
		return value;
	}
}

/**
 * The icon id for a link's address: 8 hex digits of a 32-bit FNV-1a hash, so settings sync stays
 * small. The same address gives the same id in every browser, which is what keeps icons in place
 * when the settings sync in from another one.
 */
export function iconIdFor(href: string): string {
	let hash = 0x811c9dc5;
	for (const byte of new TextEncoder().encode(canonicalHref(href))) {
		hash ^= byte;
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
}

interface IconLink {
	href: string;
	icon?: string | undefined;
}

/**
 * The icon a link shows on this browser: the one its stored id names, or else this browser's icon
 * for its address. The synced settings don't decide whether a link has an icon, because they may
 * come from a browser that never found one; an icon found here stays until it's removed here.
 */
export function iconFor(icons: Icons, link: IconLink): string | undefined {
	return (link.icon ? icons[link.icon] : undefined) ?? icons[iconIdFor(link.href)];
}

/** The ids a link may use: the one it names, if any, and the one for its address. */
function usedIconIds(links: IconLink[]): Set<string> {
	return new Set(links.flatMap((link) => (link.icon ? [link.icon, iconIdFor(link.href)] : [iconIdFor(link.href)])));
}

/** The ids a link's icon may be stored under here, for removing it. */
export function iconIdsOf(link: IconLink): string[] {
	const id = iconIdFor(link.href);
	return link.icon && link.icon !== id ? [link.icon, id] : [id];
}

/**
 * Copies each icon stored under an id that didn't come from its link's address to the address's
 * id, so it survives settings from another browser that use that id. Returns undefined when there
 * is nothing to copy. Only touches this browser's icons; the synced settings stay as they are.
 */
export function withAddressIds(icons: Icons, settings: Settings): Icons | undefined {
	let next: Icons | undefined;
	for (const link of settings.flatMap((column) => column.links)) {
		const src = link.icon ? icons[link.icon] : undefined;
		const id = iconIdFor(link.href);
		if (src && !icons[id] && !next?.[id]) {
			next ??= { ...icons };
			next[id] = src;
		}
	}
	return next;
}

/**
 * Only the icons some link still uses, so removed links don't leave icons behind. A link keeps its
 * address's icon whether or not the settings name one.
 */
export function pruneIcons(icons: Icons, settings: Settings): Icons {
	const used = usedIconIds(settings.flatMap((column) => column.links));
	return Object.fromEntries(Object.entries(icons).filter(([id]) => used.has(id)));
}

/**
 * What an options page stores when it saves. `stored` is what's in storage now, which another page
 * or the background worker may have changed; `saved` is what this page last loaded or saved, and
 * `edited` is what it shows. Icons this page found or uploaded win, icons it removed stay removed,
 * and everything else stored stays, so a save from one page never drops another page's icons.
 */
export function iconsToSave(stored: Icons, saved: Icons, edited: Icons, settings: Settings): Icons {
	const changed = Object.entries(edited).filter(([id, src]) => saved[id] !== src);
	const removed = new Set(Object.keys(saved).filter((id) => edited[id] === undefined));
	const merged: Icons = { ...pruneIcons(edited, settings), ...stored, ...Object.fromEntries(changed) };
	return Object.fromEntries(Object.entries(merged).filter(([id]) => !removed.has(id)));
}
