import { browser } from "wxt/browser";

/** Whether the new tab page shows the search box. In sync storage, like the theme. */
export const showSearchKey = "showSearch";

/** On unless it was switched off, so anything else stored, or nothing yet, shows the box. */
export function parseShowSearch(raw: unknown): boolean {
	return raw !== false;
}

export async function loadShowSearch(): Promise<boolean> {
	const stored = await browser.storage.sync.get(showSearchKey);
	return parseShowSearch(stored[showSearchKey]);
}

export async function saveShowSearch(show: boolean): Promise<void> {
	await browser.storage.sync.set({ [showSearchKey]: show });
}

/** Text worth sending to the search engine, or undefined for a blank box. */
export function searchText(raw: string): string | undefined {
	const text = raw.trim();
	return text.length > 0 ? text : undefined;
}
