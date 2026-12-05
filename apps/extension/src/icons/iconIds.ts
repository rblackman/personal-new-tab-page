import type { Icons } from "../storage/icons";
import type { Settings } from "../storage/settings";

/**
 * Which stored icon a link shows. Ids come from the link's address, so every browser that shares
 * the synced settings stores a site's icon under the same id. Nothing here touches storage, so it
 * can be tested on its own.
 */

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
 * The icon a link shows on this browser. A link with no icon shows its letter. One whose stored id
 * isn't here, as with ids made before they came from the address, uses this browser's icon for its
 * address when there is one.
 */
export function iconFor(icons: Icons, link: IconLink): string | undefined {
	if (!link.icon) {
		return undefined;
	}
	return icons[link.icon] ?? icons[iconIdFor(link.href)];
}

/** The ids a link with an icon may use: the one it names and the one for its address. */
function usedIconIds(links: IconLink[]): Set<string> {
	return new Set(links.flatMap((link) => (link.icon ? [link.icon, iconIdFor(link.href)] : [])));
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

/** Only the icons some link still uses, so removed links don't leave icons behind. */
export function pruneIcons(icons: Icons, settings: Settings): Icons {
	const used = usedIconIds(settings.flatMap((column) => column.links));
	return Object.fromEntries(Object.entries(icons).filter(([id]) => used.has(id)));
}
