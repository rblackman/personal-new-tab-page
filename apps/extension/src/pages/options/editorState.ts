import type { Icons } from "../../storage/icons";
import type { Settings } from "../../storage/settings";

/**
 * The options form edits a draft of the settings. Every column, link and sub-link carries a key
 * that only lives in the page, so React and the drag and drop lists can track an item while its
 * text changes. Nothing here touches storage, so it can be tested on its own.
 */
export interface DraftSubLink {
	key: string;
	text: string;
	href: string;
}

export interface DraftLink {
	key: string;
	text: string;
	href: string;
	/** Id of the link's icon in local storage, or an old built-in icon name, or none. */
	icon: string | undefined;
	subLinks: DraftSubLink[];
}

export interface DraftColumn {
	key: string;
	title: string;
	links: DraftLink[];
}

/** The new tab page shows this many columns, so the form always offers at least this many. */
export const shownColumnCount = 2;
export const defaultColumnTitles = ["Links", "More links"] as const;

let lastKey = 0;
/** A key unique within this page. */
export function newKey(prefix: string): string {
	lastKey += 1;
	return `${prefix}${lastKey}`;
}

export function emptyLink(): DraftLink {
	return { key: newKey("link"), text: "", href: "", icon: undefined, subLinks: [] };
}

export function emptySubLink(): DraftSubLink {
	return { key: newKey("sub"), text: "", href: "" };
}

/** Builds the form's draft, adding empty columns up to the two the new tab page shows. */
export function toDraft(settings: Settings): DraftColumn[] {
	const columns: DraftColumn[] = settings.map((column) => ({
		key: newKey("column"),
		title: column.title,
		links: column.links.map((link) => ({
			key: newKey("link"),
			text: link.text,
			href: link.href,
			icon: link.icon,
			subLinks: (link.subLinks ?? []).map((subLink) => ({ key: newKey("sub"), ...subLink })),
		})),
	}));
	for (let index = columns.length; index < shownColumnCount; index += 1) {
		columns.push({ key: newKey("column"), title: defaultColumnTitles[index] ?? "Links", links: [] });
	}
	return columns;
}

/**
 * Turns the draft back into settings, trimming spaces and leaving out empty optional parts.
 * Empty columns past the two the page shows are dropped.
 */
export function fromDraft(columns: DraftColumn[]): Settings {
	const settings: Settings = columns.map((column) => ({
		title: column.title.trim(),
		links: column.links.map((link) => {
			const subLinks = link.subLinks.map((subLink) => ({ text: subLink.text.trim(), href: subLink.href.trim() }));
			return {
				text: link.text.trim(),
				href: link.href.trim(),
				...(link.icon ? { icon: link.icon } : {}),
				...(subLinks.length > 0 ? { subLinks } : {}),
			};
		}),
	}));
	while (settings.length > shownColumnCount && settings.at(-1)?.links.length === 0) {
		settings.pop();
	}
	return settings;
}

/** Why an address can't be used for a link, or undefined when it can. */
export function hrefProblem(href: string): string | undefined {
	const value = href.trim();
	if (!value) {
		return "Enter the address.";
	}
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return "Enter a full address, starting with https://";
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") {
		return "Only http and https addresses work here.";
	}
	return undefined;
}

/** Why a link can't be saved, or undefined when it can. */
export function linkProblem(link: DraftLink): string | undefined {
	if (!link.text.trim()) {
		return "Every link needs a name.";
	}
	const href = hrefProblem(link.href);
	if (href) {
		return `${link.text.trim()}: ${href}`;
	}
	for (const subLink of link.subLinks) {
		if (!subLink.text.trim()) {
			return `${link.text.trim()}: every sub-link needs a name.`;
		}
		const subHref = hrefProblem(subLink.href);
		if (subHref) {
			return `${link.text.trim()}, ${subLink.text.trim()}: ${subHref}`;
		}
	}
	return undefined;
}

/** The first problem that stops the draft from being saved, or undefined. */
export function draftProblem(columns: DraftColumn[]): string | undefined {
	for (const column of columns) {
		for (const link of column.links) {
			const problem = linkProblem(link);
			if (problem) {
				return problem;
			}
		}
	}
	return undefined;
}

/** Only the icons some link still uses, so removed links don't leave icons behind. */
export function pruneIcons(icons: Icons, settings: Settings): Icons {
	const used = new Set(settings.flatMap((column) => column.links.flatMap((link) => (link.icon ? [link.icon] : []))));
	return Object.fromEntries(Object.entries(icons).filter(([id]) => used.has(id)));
}

export function setColumnTitle(columns: DraftColumn[], columnKey: string, title: string): DraftColumn[] {
	return columns.map((column) => (column.key === columnKey ? { ...column, title } : column));
}

export function removeColumn(columns: DraftColumn[], columnKey: string): DraftColumn[] {
	return columns.filter((column) => column.key !== columnKey);
}

/** Replaces the link with the same key, or adds it to the end of the column when it's new. */
export function putLink(columns: DraftColumn[], columnKey: string, link: DraftLink): DraftColumn[] {
	return columns.map((column) => {
		const index = column.links.findIndex((existing) => existing.key === link.key);
		if (index >= 0) {
			return { ...column, links: column.links.with(index, link) };
		}
		return column.key === columnKey ? { ...column, links: [...column.links, link] } : column;
	});
}

export function removeLink(columns: DraftColumn[], linkKey: string): DraftColumn[] {
	return columns.map((column) => ({ ...column, links: column.links.filter((link) => link.key !== linkKey) }));
}

export function findLink(columns: DraftColumn[], linkKey: string): DraftLink | undefined {
	for (const column of columns) {
		const link = column.links.find((candidate) => candidate.key === linkKey);
		if (link) {
			return link;
		}
	}
	return undefined;
}

export type MoveTarget =
	| { columnKey: string; key: string; dropPosition: "before" | "after" }
	/** The end of the column, as when dropping on an empty list. */
	| { columnKey: string; key?: undefined };

/**
 * Moves links, in their current order, to a place in any column. Moving onto one of the moved
 * links themselves leaves everything where it was.
 */
export function moveLinks(columns: DraftColumn[], keys: Iterable<string>, target: MoveTarget): DraftColumn[] {
	const moving = new Set(keys);
	if (target.key !== undefined && moving.has(target.key)) {
		return columns;
	}
	const moved = columns.flatMap((column) => column.links.filter((link) => moving.has(link.key)));
	if (moved.length === 0 || !columns.some((column) => column.key === target.columnKey)) {
		return columns;
	}

	return columns.map((column) => {
		const kept = column.links.filter((link) => !moving.has(link.key));
		if (column.key !== target.columnKey) {
			return kept.length === column.links.length ? column : { ...column, links: kept };
		}
		let index = kept.length;
		if (target.key !== undefined) {
			const at = kept.findIndex((link) => link.key === target.key);
			if (at >= 0) {
				index = target.dropPosition === "before" ? at : at + 1;
			}
		}
		return { ...column, links: kept.toSpliced(index, 0, ...moved) };
	});
}

/** Links that have no icon this browser holds, so the bulk lookup can fill them in. */
export function linksWithoutIcon(columns: DraftColumn[], icons: Icons): DraftLink[] {
	return columns.flatMap((column) =>
		column.links.filter((link) => !(link.icon && icons[link.icon]) && hrefProblem(link.href) === undefined),
	);
}

/** Sets a link's icon by key, wherever it is. */
export function setLinkIcon(columns: DraftColumn[], linkKey: string, icon: string | undefined): DraftColumn[] {
	return columns.map((column) => ({
		...column,
		links: column.links.map((link) => (link.key === linkKey ? { ...link, icon } : link)),
	}));
}
