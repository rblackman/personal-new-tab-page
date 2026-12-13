// Checks that run inside a page through page.evaluate. Each function is sent to the browser as text,
// so it can't use anything from outside its own body.
import { mkdirSync } from "node:fs";
import type { Page } from "playwright";

const shotsDir = new URL("../.output/browser-checks/", import.meta.url).pathname;

/**
 * Saves a picture of the page to .output/browser-checks, which CI uploads, so layouts that the checks
 * pass can still be looked at.
 */
export async function saveShot(page: Page, name: string): Promise<void> {
	mkdirSync(shotsDir, { recursive: true });
	await page.screenshot({ path: `${shotsDir}${name.replaceAll(/[^a-z0-9-]+/gi, "-").toLowerCase()}.png` });
}

export interface ContrastProblem {
	text: string;
	ratio: number;
	needed: number;
	color: string;
}

/**
 * Finds visible text whose contrast with what's behind it is under WCAG AA (4.5:1, or 3:1 for large
 * text). That covers text nodes, aria-hidden ones included since they still show, and the values and
 * placeholders of text fields. Backgrounds are composited from the text up through its ancestors.
 * Where an element has a background image file (the page's patterns), the colors under it are
 * unknown, so the text has to pass over both black and white. Cards are nearly opaque, so that's a
 * fair test for text on a card. Gradients are left out: here they only draw thin bars, like the stat
 * bars under a label.
 */
export function contrastProblems(page: Page): Promise<ContrastProblem[]> {
	return page.evaluate(() => {
		type Rgba = [number, number, number, number];

		const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
		if (!probe) {
			throw new Error("No 2D canvas");
		}
		/** Turns any CSS color into sRGB 0-255 and alpha 0-1, by painting it. */
		const parse = (css: string): Rgba => {
			probe.clearRect(0, 0, 1, 1);
			probe.fillStyle = "#000";
			probe.fillStyle = css;
			probe.fillRect(0, 0, 1, 1);
			const [r = 0, g = 0, b = 0, a = 0] = probe.getImageData(0, 0, 1, 1).data;
			return [r, g, b, a / 255];
		};
		const over = (top: Rgba, bottom: Rgba): Rgba => {
			const a = top[3] + bottom[3] * (1 - top[3]);
			if (a === 0) {
				return [0, 0, 0, 0];
			}
			const mix = (i: 0 | 1 | 2) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a;
			return [mix(0), mix(1), mix(2), a];
		};
		const luminance = ([r, g, b]: Rgba) => {
			const channel = (value: number) => {
				const c = value / 255;
				return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
			};
			return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
		};
		const ratio = (a: Rgba, b: Rgba) => {
			const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
			return (hi + 0.05) / (lo + 0.05);
		};

		/** The background layers behind an element, nearest first, and whether an image lies under them. */
		const layers = (element: Element): { colors: Rgba[]; image: boolean } => {
			const colors: Rgba[] = [];
			for (let node: Element | null = element; node; node = node.parentElement) {
				const style = getComputedStyle(node);
				// An element's image is painted over its own color, so it hides that color too.
				if (style.backgroundImage.includes("url(")) {
					return { colors, image: true };
				}
				const color = parse(style.backgroundColor);
				if (color[3] > 0) {
					colors.push(color);
				}
				if (color[3] >= 1) {
					return { colors, image: false };
				}
			}
			return { colors, image: false };
		};

		// aria-hidden only hides text from screen readers, so it isn't a reason to skip text here.
		const hidden = (element: Element) => {
			for (let node: Element | null = element; node; node = node.parentElement) {
				const style = getComputedStyle(node);
				if (
					style.visibility === "hidden" ||
					style.display === "none" ||
					Number(style.opacity) === 0 ||
					style.clipPath === "inset(50%)"
				) {
					return true;
				}
			}
			return false;
		};

		const problems: ContrastProblem[] = [];
		/** Checks one piece of text drawn in `color` on `element`. */
		const check = (element: Element, text: string, color: string) => {
			const box = element.getBoundingClientRect();
			if (box.width === 0 || box.height === 0 || hidden(element)) {
				return;
			}
			// Disabled controls are exempt from the contrast rule.
			if (element.closest(":disabled, [aria-disabled='true'], [data-disabled]")) {
				return;
			}
			const style = getComputedStyle(element);
			const size = Number.parseFloat(style.fontSize);
			const bold = Number(style.fontWeight) >= 700;
			const needed = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;

			const { colors, image } = layers(element);
			const bases: Rgba[] = image
				? [
						[0, 0, 0, 1],
						[255, 255, 255, 1],
					]
				: [[255, 255, 255, 1]];
			let worst = Number.POSITIVE_INFINITY;
			const backgrounds = bases.map((base) => colors.reduceRight<Rgba>((under, layer) => over(layer, under), base));
			for (const background of backgrounds) {
				worst = Math.min(worst, ratio(over(parse(color), background), background));
			}
			// Over an image, the background can be anything between what it is over black and over white.
			// Black and white aren't the worst case: when solid text's own luminance falls in that range,
			// some pixel could match it.
			const textColor = parse(color);
			if (image && textColor[3] >= 1) {
				const [lo, hi] = backgrounds.map(luminance).sort((a, b) => a - b) as [number, number];
				const own = luminance(textColor);
				if (own >= lo && own <= hi) {
					worst = 1;
				}
			}
			if (worst < needed) {
				problems.push({ text: text.trim().slice(0, 40), ratio: Math.round(worst * 100) / 100, needed, color });
			}
		};

		const seen = new Set<Element>();
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const element = node.parentElement;
			const text = node.textContent ?? "";
			if (!element || seen.has(element) || !text.trim()) {
				continue;
			}
			seen.add(element);
			check(element, text, getComputedStyle(element).color);
		}

		// A field's value and placeholder aren't text nodes, so the walk above never meets them.
		const textTypes = new Set(["text", "search", "email", "url", "tel", "number", "password"]);
		for (const field of document.querySelectorAll("input, textarea")) {
			if (field instanceof HTMLInputElement && !textTypes.has(field.type)) {
				continue;
			}
			if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
				continue;
			}
			if (field.value.trim()) {
				check(field, field.value, getComputedStyle(field).color);
			} else if (field.placeholder.trim()) {
				check(field, field.placeholder, getComputedStyle(field, "::placeholder").color);
			}
		}
		return problems;
	});
}

export interface Overflow {
	scrollWidth: number;
	scrollHeight: number;
	innerWidth: number;
	innerHeight: number;
}

/** The elements that reach furthest past the window's right edge, for a message about sideways scrolling. */
export function widestElements(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const describe = (element: Element) => {
			const classes = [...element.classList].map((name) => `.${name}`).join("");
			return `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${classes}`;
		};
		const wide: { name: string; right: number }[] = [];
		for (const element of document.body.querySelectorAll("*")) {
			const { right } = element.getBoundingClientRect();
			// Only the outermost element past the edge, not every child inside it.
			const parentRight = element.parentElement?.getBoundingClientRect().right ?? 0;
			if (right > window.innerWidth + 1 && parentRight <= window.innerWidth + 1) {
				wide.push({ name: describe(element), right: Math.round(right) });
			}
		}
		return wide
			.sort((a, b) => b.right - a.right)
			.slice(0, 5)
			.map(({ name, right }) => `${name} (right edge at ${right}px)`);
	});
}

export function overflow(page: Page): Promise<Overflow> {
	return page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		scrollHeight: document.documentElement.scrollHeight,
		innerWidth: window.innerWidth,
		innerHeight: window.innerHeight,
	}));
}

export interface FocusStop {
	/** Role or tag and accessible text, for messages. */
	name: string;
	/** An outline or box shadow shows on the element, or an outline on the label or track drawn for it. */
	indicator: boolean;
	/** The element's middle is on screen and nothing else is drawn on top of it. */
	visible: boolean;
	inDialog: boolean;
}

/** Describes whatever has focus now, or returns null when nothing in the page has it. */
export function focusStop(page: Page): Promise<FocusStop | null> {
	return page.evaluate(() => {
		const active = document.activeElement;
		if (!active || active === document.body || active === document.documentElement) {
			return null;
		}
		const label =
			active.getAttribute("aria-label") ??
			(active instanceof HTMLInputElement ? active.labels?.[0]?.textContent : null) ??
			active.textContent ??
			"";
		const name = `${active.getAttribute("role") ?? active.tagName.toLowerCase()} "${label.trim().slice(0, 40)}"`;

		// An outline on a clipped element can't be seen, so it doesn't count as a ring.
		const clipped = (element: Element) => {
			const style = getComputedStyle(element);
			const box = element.getBoundingClientRect();
			return (
				style.clipPath === "inset(50%)" ||
				style.clip === "rect(0px, 0px, 0px, 0px)" ||
				box.width <= 1 ||
				box.height <= 1
			);
		};
		const outlined = (element: Element) => {
			const style = getComputedStyle(element);
			return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 1 && !clipped(element);
		};
		// react-aria hides a radio, checkbox or switch's real input and draws focus on its label, or on a
		// part inside the label like the switch's track.
		const drawn = active.closest("[data-focus-visible]") ?? active;
		const drawnParts = drawn === active ? [] : [drawn, ...drawn.querySelectorAll("*")];
		const own = clipped(active)
			? false
			: outlined(active) ||
				getComputedStyle(active).boxShadow !== "none" ||
				// A field can leave the ring to the box around it (the search form uses :has()). Ancestors
				// count for outlines only, since cards always have a box shadow.
				[active.parentElement, active.parentElement?.parentElement].some(
					(element) => element instanceof HTMLElement && outlined(element),
				);
		const indicator = own || drawnParts.some(outlined);

		const box = drawn.getBoundingClientRect();
		const x = box.left + box.width / 2;
		const y = box.top + box.height / 2;
		const onScreen = x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
		const top = onScreen ? document.elementFromPoint(x, y) : null;
		const visible = top !== null && (drawn.contains(top) || top.contains(drawn));

		return { name, indicator, visible, inDialog: active.closest("dialog[open]") !== null };
	});
}

/**
 * Presses Tab from the top of the page until focus leaves it or comes back round to the first stop,
 * and returns every stop. `stuck` is true when focus comes back to any other stop, which means a loop
 * that leaves later controls out of reach, or when it's still going after `limit` presses.
 */
export async function tabThrough(page: Page, limit = 120): Promise<{ stops: FocusStop[]; stuck: boolean }> {
	await page.evaluate(() => {
		for (const element of document.querySelectorAll("[data-tab-stop]")) {
			element.removeAttribute("data-tab-stop");
		}
		if (document.activeElement instanceof HTMLElement) {
			document.activeElement.blur();
		}
		window.scrollTo(0, 0);
	});
	const stops: FocusStop[] = [];
	for (let press = 0; press < limit; press++) {
		await page.keyboard.press("Tab");
		// Numbers each element as it's reached. Coming back to the first means focus has gone round;
		// coming back to a later one means it's caught in a loop.
		const again = await page.evaluate((count) => {
			const active = document.activeElement;
			if (!active || active === document.body) {
				return null;
			}
			const seen = active.getAttribute("data-tab-stop");
			if (seen === null) {
				active.setAttribute("data-tab-stop", String(count));
			}
			return seen;
		}, stops.length);
		const stop = await focusStop(page);
		if (stop === null || again === "0") {
			return { stops, stuck: false };
		}
		if (again !== null) {
			return { stops, stuck: true };
		}
		stops.push(stop);
	}
	return { stops, stuck: true };
}
