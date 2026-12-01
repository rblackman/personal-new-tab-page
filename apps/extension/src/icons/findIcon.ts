import { browser } from "wxt/browser";
import {
	type HeadLink,
	headLinkCandidates,
	type IconCandidate,
	manifestCandidates,
	originPattern,
	rankCandidates,
} from "./candidates";
import { normalizeIcon } from "./normalizeIcon";
import { isCoveredBy } from "./sitePermissions";

/**
 * Thrown when an icon is on a site the extension may not read yet. The options page asks for these
 * origins on the user's next click, since the browser only shows a permission prompt for a click.
 */
export class NeedsAccessError extends Error {
	readonly origins: string[];

	constructor(origins: string[]) {
		const hosts = origins.map((origin) => new URL(origin.replace("/*", "/")).hostname).join(", ");
		super(`Allow access to ${hosts} to fetch the icon.`);
		this.name = "NeedsAccessError";
		this.origins = origins;
	}
}

const timeoutMs = 10_000;
const maxPageBytes = 2 * 1024 * 1024;

async function canRead(url: string): Promise<boolean> {
	return browser.permissions.contains({ origins: [originPattern(url)] });
}

/**
 * Fetches without cookies, so no signed-in page or personal data is read. A failed request to a
 * site the extension can't read yet becomes NeedsAccessError; the browser blocks those as CORS
 * errors, which look the same as the network being down.
 */
async function get(url: string): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(timeoutMs) });
	} catch (error) {
		if (!(await canRead(url))) {
			throw new NeedsAccessError([originPattern(url)]);
		}
		throw new Error(`Couldn't reach ${new URL(url).hostname}.`, { cause: error });
	}
	if (!response.ok) {
		throw new Error(`${new URL(url).hostname} answered ${response.status}.`);
	}
	return response;
}

async function readPage(pageUrl: string): Promise<{ finalUrl: string; html: string }> {
	const response = await get(pageUrl);
	const type = response.headers.get("content-type") ?? "";
	if (!type.includes("html")) {
		return { finalUrl: response.url || pageUrl, html: "" };
	}
	const blob = await response.blob();
	if (blob.size > maxPageBytes) {
		return { finalUrl: response.url || pageUrl, html: "" };
	}
	return { finalUrl: response.url || pageUrl, html: await blob.text() };
}

/** DOMParser builds an inert document: no scripts run and nothing it references is loaded. */
function parseHead(html: string): { manifestHref: string | null; links: HeadLink[] } {
	const doc = new DOMParser().parseFromString(html, "text/html");
	const manifestHref = doc.querySelector('link[rel~="manifest" i]')?.getAttribute("href") ?? null;
	const links = Array.from(doc.querySelectorAll("link[rel][href]"), (link) => ({
		rel: link.getAttribute("rel") ?? "",
		href: link.getAttribute("href") ?? "",
		sizes: link.getAttribute("sizes"),
	}));
	return { manifestHref, links };
}

async function manifestIcons(manifestHref: string, pageUrl: string): Promise<IconCandidate[]> {
	const manifestUrl = new URL(manifestHref, pageUrl).href;
	try {
		const response = await get(manifestUrl);
		return manifestCandidates(await response.json(), manifestUrl);
	} catch (error) {
		if (error instanceof NeedsAccessError) {
			throw error;
		}
		// A broken manifest isn't fatal; the page's own icon tags may still work.
		return [];
	}
}

/** Lists what the site offers, best first: its manifest icons, its icon tags, then /favicon.ico. */
async function listCandidates(pageUrl: string): Promise<IconCandidate[]> {
	const fallback: IconCandidate = { url: new URL("/favicon.ico", pageUrl).href, size: 0 };
	let page: { finalUrl: string; html: string };
	try {
		page = await readPage(pageUrl);
	} catch (error) {
		if (error instanceof NeedsAccessError) {
			throw error;
		}
		// Some pages redirect to a sign-in site or refuse robots; the favicon may still load.
		return [fallback];
	}

	const { manifestHref, links } = parseHead(page.html);
	const fromManifest = manifestHref ? await manifestIcons(manifestHref, page.finalUrl) : [];
	const fromTags = headLinkCandidates(links, page.finalUrl);
	return rankCandidates([...fromManifest, ...fromTags, { url: new URL("/favicon.ico", page.finalUrl).href, size: 0 }]);
}

/**
 * Finds the best icon a site offers for a link and returns it as a 64 px PNG data URL. Tries each
 * candidate in turn. Throws NeedsAccessError when the only icons left are on sites the extension
 * may not read yet, and an Error when the site has no usable icon.
 */
export async function findIcon(pageUrl: string): Promise<string> {
	const candidates = await listCandidates(pageUrl);
	const blocked = new Set<string>();

	for (const candidate of candidates) {
		try {
			const response = await get(candidate.url);
			return await normalizeIcon(await response.blob());
		} catch (error) {
			if (error instanceof NeedsAccessError) {
				for (const origin of error.origins) {
					blocked.add(origin);
				}
			}
			// Otherwise try the next candidate.
		}
	}

	if (blocked.size > 0) {
		throw new NeedsAccessError([...blocked]);
	}
	throw new Error(`${new URL(pageUrl).hostname} doesn't offer an icon this page can use. Upload one instead.`);
}

/** The installed manifest doesn't let this extension ask for site access, so no prompt can show. */
export class SiteAccessUnavailableError extends Error {
	constructor() {
		super(
			"This browser is still using the extension's old settings, which don't allow asking for site access. Reload the extension on the extensions page, then try again.",
		);
		this.name = "SiteAccessUnavailableError";
	}
}

/**
 * Asks for permission to read these sites. Call it first thing in a click handler, before any
 * await, or the browser refuses to show the prompt. Returns the origins this call newly granted,
 * so they can be given back with releaseAccess once the icons are found, or null when the user
 * says no. Throws SiteAccessUnavailableError when the loaded manifest doesn't cover the sites,
 * as after rebuilding an unpacked extension without reloading it.
 */
export async function requestAccess(origins: string[]): Promise<string[] | null> {
	const unique = [...new Set(origins)];
	// Reading the manifest is synchronous, so the click still counts for the prompt below.
	const manifest = browser.runtime.getManifest() as { optional_host_permissions?: string[] };
	const declared = manifest.optional_host_permissions ?? [];
	if (!unique.every((origin) => isCoveredBy(origin, declared))) {
		throw new SiteAccessUnavailableError();
	}
	const request = browser.permissions.request({ origins: unique });
	const alreadyGranted = await Promise.all(unique.map((origin) => browser.permissions.contains({ origins: [origin] })));
	if (!(await request)) {
		return null;
	}
	return unique.filter((_, index) => !alreadyGranted[index]);
}

/** Gives back site access granted only to look for icons, so the extension keeps no more than it needs. */
export async function releaseAccess(origins: string[]): Promise<void> {
	if (origins.length === 0) {
		return;
	}
	try {
		await browser.permissions.remove({ origins });
	} catch (error) {
		console.warn("Couldn't give back site access", error);
	}
}
