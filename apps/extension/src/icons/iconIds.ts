import type { Icons } from "../storage/icons";
import type { Settings } from "../storage/settings";

/**
 * Which stored icon a link shows. Each browser keeps its own icons, under an id that comes from the
 * link's address, so a link's icon depends only on its address and on what this browser found. The
 * synced settings carry no say in it: an `icon` there is a leftover from older versions, which
 * older builds on other computers still read, so it's left as it is. Nothing here touches storage,
 * so it can be tested on its own.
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
 * The icon a link shows on this browser: this browser's icon for its address. The `icon` in the
 * synced settings isn't read. It may come from another computer, where it can name that computer's
 * icon, or name another site's address once the link's address was edited, so trusting it showed
 * the wrong icon or none.
 */
export function iconFor(icons: Icons, link: { href: string }): string | undefined {
	return icons[iconIdFor(link.href)];
}

/** The ids the links use: one for each address. */
function usedIconIds(links: IconLink[]): Set<string> {
	return new Set(links.map((link) => iconIdFor(link.href)));
}

/**
 * Every id an icon for these addresses may be stored under here: each address's own id and any id
 * a link to one of them names, such as an old random one. Removing an icon removes all of them, so
 * no other link's id, and no copy the background worker makes from one, brings it back.
 */
export function iconIdsForAddresses(links: IconLink[], hrefs: string[]): string[] {
	const addressIds = new Set(hrefs.map(iconIdFor));
	// An `icon` that is another link's address id names that site's icon, not an old alias.
	const otherIds = new Set(links.map((link) => iconIdFor(link.href)).filter((id) => !addressIds.has(id)));
	const ids = new Set(addressIds);
	for (const link of links) {
		if (link.icon && addressIds.has(iconIdFor(link.href)) && !otherIds.has(link.icon)) {
			ids.add(link.icon);
		}
	}
	return [...ids];
}

/**
 * Copies each icon this browser stored under an old random id, which its link's `icon` names, to
 * the id for the link's address, which is where iconFor looks. Returns undefined when there is
 * nothing to copy. Only touches this browser's icons; the synced settings stay as they are.
 *
 * An `icon` that is another address's id isn't a random id: it was left behind when the link's
 * address changed, so it names the old site's icon and is skipped.
 */
export function withAddressIds(icons: Icons, settings: Settings): Icons | undefined {
	const links = settings.flatMap((column) => column.links);
	const addressIds = new Set(links.map((link) => iconIdFor(link.href)));
	let next: Icons | undefined;
	for (const link of links) {
		const id = iconIdFor(link.href);
		const legacy = link.icon && !addressIds.has(link.icon) ? link.icon : undefined;
		const src = legacy ? icons[legacy] : undefined;
		if (src && !icons[id] && !next?.[id]) {
			next ??= { ...icons };
			next[id] = src;
		}
	}
	return next;
}

/**
 * Only the icons for addresses some link still has, so removed links don't leave icons behind.
 * Icons under old random ids go too, once withAddressIds has copied them.
 */
export function pruneIcons(icons: Icons, settings: Settings): Icons {
	const used = usedIconIds(settings.flatMap((column) => column.links));
	return Object.fromEntries(Object.entries(icons).filter(([id]) => used.has(id)));
}

/**
 * What an options page stores when it saves. `stored` is what's in storage now, which another page
 * or the background worker may have changed; `saved` is what this page last loaded or saved, and
 * `edited` is what it shows. `removed` holds the ids whose icon was removed on this page since then,
 * whether or not the page had loaded them. Icons this page found or uploaded win, removed icons stay
 * removed, and everything else stored stays, so a save from one page never drops another's icons.
 */
export function iconsToSave(
	stored: Icons,
	saved: Icons,
	edited: Icons,
	removed: Iterable<string>,
	settings: Settings,
): Icons {
	// An id removed and then found or uploaded again before saving isn't gone.
	const gone = new Set([...removed, ...Object.keys(saved)].filter((id) => edited[id] === undefined));
	const kept = (icons: Icons): Icons => Object.fromEntries(Object.entries(icons).filter(([id]) => !gone.has(id)));
	const changed = Object.fromEntries(Object.entries(edited).filter(([id, src]) => saved[id] !== src));
	return { ...kept(pruneIcons(edited, settings)), ...kept(stored), ...changed };
}
