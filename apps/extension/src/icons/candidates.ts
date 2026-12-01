import { z } from "zod";

/** An image a site offers as its icon, before it is downloaded. */
export interface IconCandidate {
	url: string;
	/** Largest side in px. Infinity for a scalable icon ("any"), 0 when the site didn't say. */
	size: number;
}

/** The icon size the new tab page draws at 2x, so smaller icons look soft. */
export const targetIconSize = 64;

/** Reads a `sizes` value such as "16x16 32x32" or "any" as its largest side. */
export function parseSizes(sizes: string | null | undefined): number {
	if (!sizes) {
		return 0;
	}
	let largest = 0;
	for (const token of sizes.trim().toLowerCase().split(/\s+/)) {
		if (token === "any") {
			return Number.POSITIVE_INFINITY;
		}
		const match = /^(\d+)x(\d+)$/.exec(token);
		if (match) {
			largest = Math.max(largest, Number(match[1]), Number(match[2]));
		}
	}
	return largest;
}

/** Resolves a site's icon address, keeping only http and https. */
export function resolveIconUrl(src: string, base: string): string | undefined {
	try {
		const url = new URL(src, base);
		if (url.protocol !== "https:" && url.protocol !== "http:") {
			return undefined;
		}
		return url.href;
	} catch {
		return undefined;
	}
}

const manifestSchema = z.looseObject({
	icons: z
		.array(
			z.looseObject({
				src: z.string(),
				sizes: z.string().optional(),
				purpose: z.string().optional(),
			}),
		)
		.optional(),
});

/** Icons from a web app manifest. Maskable and monochrome icons are cropped or tinted, so skip them. */
export function manifestCandidates(manifest: unknown, manifestUrl: string): IconCandidate[] {
	const parsed = manifestSchema.safeParse(manifest);
	if (!parsed.success || !parsed.data.icons) {
		return [];
	}
	const candidates: IconCandidate[] = [];
	for (const icon of parsed.data.icons) {
		const purposes = (icon.purpose ?? "any").toLowerCase().split(/\s+/);
		if (!purposes.includes("any")) {
			continue;
		}
		const url = resolveIconUrl(icon.src, manifestUrl);
		if (url) {
			candidates.push({ url, size: parseSizes(icon.sizes) });
		}
	}
	return candidates;
}

/** A `<link>` from the page's head, as the browser code reads it. */
export interface HeadLink {
	rel: string;
	href: string;
	sizes?: string | null | undefined;
}

/** Icons from the page's `<link rel="icon">` and `<link rel="apple-touch-icon">` tags. */
export function headLinkCandidates(links: HeadLink[], pageUrl: string): IconCandidate[] {
	const candidates: IconCandidate[] = [];
	for (const link of links) {
		const rels = link.rel.toLowerCase().split(/\s+/);
		const isIcon = rels.includes("icon");
		const isTouchIcon = rels.includes("apple-touch-icon") || rels.includes("apple-touch-icon-precomposed");
		if (!isIcon && !isTouchIcon) {
			continue;
		}
		const url = resolveIconUrl(link.href, pageUrl);
		if (!url) {
			continue;
		}
		const size = parseSizes(link.sizes);
		// Touch icons without sizes are 180 px by convention.
		candidates.push({ url, size: size === 0 && isTouchIcon ? 180 : size });
	}
	return candidates;
}

/**
 * Orders candidates best first: the smallest at least `target` px (scalable counts as exact),
 * then those of unknown size, then smaller ones, largest first. Duplicates are dropped.
 */
export function rankCandidates(candidates: IconCandidate[], target = targetIconSize): IconCandidate[] {
	function tier(size: number): number {
		if (size >= target) {
			return 0;
		}
		return size === 0 ? 1 : 2;
	}
	function closeness(size: number): number {
		if (size === Number.POSITIVE_INFINITY) {
			return 0;
		}
		return size >= target ? size - target : target - size;
	}

	const seen = new Set<string>();
	const unique = candidates.filter((candidate) => {
		if (seen.has(candidate.url)) {
			return false;
		}
		seen.add(candidate.url);
		return true;
	});
	return unique.toSorted((a, b) => tier(a.size) - tier(b.size) || closeness(a.size) - closeness(b.size));
}

/** The pattern a host permission request needs for this address. */
export function originPattern(url: string): string {
	const { protocol, hostname } = new URL(url);
	return `${protocol}//${hostname}/*`;
}

/** An IP address or a single name such as `intranet`, which has no subdomains to cover. */
function isPlainHost(hostname: string): boolean {
	return !hostname.includes(".") || hostname.startsWith("[") || /^\d+(\.\d+){3}$/.test(hostname);
}

/**
 * The site access to ask for so a lookup on this address can follow the usual redirects: http to
 * https, and between example.com and www.example.com or another of its subdomains. A fetch from
 * the options page fails when a redirect lands on a host the extension may not read, so asking for
 * the exact host alone isn't enough for most sites.
 */
export function accessPatterns(url: string): string[] {
	const { hostname } = new URL(url);
	const site = hostname.replace(/^www\./, "");
	const host = isPlainHost(hostname) || !site.includes(".") ? hostname : `*.${site}`;
	return [`https://${host}/*`, `http://${host}/*`];
}

/** A pattern as a person reads it: `https://*.example.com/*` is example.com. */
export function patternHost(pattern: string): string {
	const host = /^[a-z*]+:\/\/([^/]+)/.exec(pattern)?.[1] ?? pattern;
	return host.replace(/^\*\./, "");
}

/** The hosts in a list of patterns, once each, for a message. */
export function patternHosts(patterns: readonly string[]): string[] {
	return [...new Set(patterns.map(patternHost))];
}

/**
 * One pass over the head: a comment, or a script, style or similar block (whose text can look like
 * a tag), is matched whole and skipped; a `<link>` tag is read. Nothing is cut out of the page, so
 * no removal can join two pieces into a new tag. An unclosed comment or block runs to the end, as
 * it does in a browser.
 */
const headToken =
	/<!--[\s\S]*?(?:-->|$)|<(script|style|template|noscript|textarea|title)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|<link\b([^>]*)>/gi;
const attribute = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const namedEntities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };

/** Decodes the character references an attribute value usually holds. */
function decodeEntities(value: string): string {
	return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, ref: string) => {
		if (ref.startsWith("#")) {
			const code = ref[1] === "x" || ref[1] === "X" ? Number.parseInt(ref.slice(2), 16) : Number(ref.slice(1));
			return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
		}
		return namedEntities[ref.toLowerCase()] ?? match;
	});
}

function readAttributes(source: string): Map<string, string> {
	const attributes = new Map<string, string>();
	for (const match of source.matchAll(attribute)) {
		const name = match[1]?.toLowerCase();
		if (!name || attributes.has(name)) {
			continue;
		}
		attributes.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ""));
	}
	return attributes;
}

/**
 * Reads the `<link>` tags in a page's head as text. It never builds a document from the page, so
 * nothing in it (an `onload` attribute, a script) is ever handed to the browser, and the extension's
 * security policy has nothing to block.
 */
export function readHead(html: string): { manifestHref: string | null; links: HeadLink[] } {
	const end = html.search(/<\/head\s*>|<body[\s>]/i);
	const head = end === -1 ? html : html.slice(0, end);
	let manifestHref: string | null = null;
	const links: HeadLink[] = [];
	for (const match of head.matchAll(headToken)) {
		const tag = match[2];
		if (tag === undefined) {
			continue;
		}
		const attributes = readAttributes(tag);
		const rel = attributes.get("rel");
		const href = attributes.get("href");
		if (!rel || !href) {
			continue;
		}
		if (manifestHref === null && rel.toLowerCase().split(/\s+/).includes("manifest")) {
			manifestHref = href;
		}
		links.push({ rel, href, sizes: attributes.get("sizes") ?? null });
	}
	return { manifestHref, links };
}
