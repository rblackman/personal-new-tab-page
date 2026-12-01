import type { Link, Settings } from "../../storage/settings";

/**
 * What the toolbar button's popup does to the settings: add the current tab as a link at the end of
 * one of the two columns the new tab page shows. Nothing here touches storage, so it can be tested
 * on its own. The caller passes the default column titles (one per column the page shows) from
 * the options page's editor, so both name an untitled column the same way.
 */

/** Longest name the popup suggests. Page titles can run long; the user can still type more. */
const maxSuggestedNameLength = 60;

export interface ColumnChoice {
	index: number;
	title: string;
}

/** The tab's address when it's a web page a link can point to, or undefined. */
export function addableUrl(url: string | undefined): string | undefined {
	if (url === undefined) {
		return undefined;
	}
	try {
		const parsed = new URL(url);
		return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : undefined;
	} catch {
		return undefined;
	}
}

/** A name for the link: the page's title, or its host when the title is blank. */
export function suggestedName(title: string | undefined, url: string): string {
	const trimmed = (title ?? "").replace(/\s+/g, " ").trim();
	const name = trimmed || new URL(url).hostname.replace(/^www\./, "");
	return name.length > maxSuggestedNameLength ? `${name.slice(0, maxSuggestedNameLength - 1).trimEnd()}…` : name;
}

/** The columns a link can go in: the ones the new tab page shows, with a default for a missing title. */
export function columnChoices(settings: Settings, defaultTitles: readonly string[]): ColumnChoice[] {
	return defaultTitles.map((defaultTitle, index) => ({
		index,
		title: settings[index]?.title.trim() || defaultTitle,
	}));
}

function sameAddress(a: string, b: string): boolean {
	try {
		return new URL(a).href === new URL(b).href;
	} catch {
		return a === b;
	}
}

/** The title of a column that already has a link to this address, or undefined. */
export function columnWithLink(settings: Settings, href: string): string | undefined {
	const column = settings.find((list) => list.links.some((link) => sameAddress(link.href, href)));
	return column?.title;
}

/** The settings with the link added at the end of a column, adding empty columns before it if needed. */
export function withLink(
	settings: Settings,
	columnIndex: number,
	link: Link,
	defaultTitles: readonly string[],
): Settings {
	const next = settings.map((list) => ({ ...list, links: [...list.links] }));
	for (let index = next.length; index <= columnIndex; index += 1) {
		next.push({ title: defaultTitles[index] ?? "Links", links: [] });
	}
	const column = next[columnIndex];
	if (column) {
		column.links.push(link);
	}
	return next;
}

/** The settings with an icon given to the newest link to this address that has none. */
export function withIcon(settings: Settings, href: string, iconId: string): Settings {
	let given = false;
	const next = settings.map((list) => ({ ...list, links: [...list.links] }));
	for (let columnIndex = next.length - 1; columnIndex >= 0 && !given; columnIndex -= 1) {
		const column = next[columnIndex];
		if (!column) {
			continue;
		}
		for (let index = column.links.length - 1; index >= 0; index -= 1) {
			const link = column.links[index];
			if (link && link.icon === undefined && sameAddress(link.href, href)) {
				column.links[index] = { ...link, icon: iconId };
				given = true;
				break;
			}
		}
	}
	return next;
}
