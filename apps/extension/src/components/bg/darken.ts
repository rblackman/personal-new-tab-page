/**
 * Makes the dark versions of the backgrounds in public/bg. Each color keeps its hue and the order
 * of its lightness against the others, so a pattern still reads the same, but every color is moved
 * into a dark, less saturated range that sits quietly behind the cards.
 *
 * `pnpm bg:dark` writes the results to public/bg/dark; a test checks they're up to date.
 */

/** The darkest and lightest a color can end up, as HSL lightness. */
const darkest = 0.06;
const lightest = 0.3;
/** How much of a color's saturation it keeps. */
const keepSaturation = 0.8;

/** The only color names the backgrounds use. */
const namedColors: Record<string, string> = {
	black: "#000000",
	red: "#ff0000",
	white: "#ffffff",
};

function expandHex(hex: string): string {
	const digits = hex.slice(1).toLowerCase();
	if (digits.length === 3) {
		return [...digits].map((digit) => digit + digit).join("");
	}
	return digits;
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const lightness = (max + min) / 2;
	if (max === min) {
		return [0, 0, lightness];
	}
	const delta = max - min;
	const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
	let hue: number;
	if (max === r) {
		hue = (g - b) / delta + (g < b ? 6 : 0);
	} else if (max === g) {
		hue = (b - r) / delta + 2;
	} else {
		hue = (r - g) / delta + 4;
	}
	return [hue / 6, saturation, lightness];
}

function hueToChannel(p: number, q: number, t: number): number {
	let hue = t;
	if (hue < 0) {
		hue += 1;
	}
	if (hue > 1) {
		hue -= 1;
	}
	if (hue < 1 / 6) {
		return p + (q - p) * 6 * hue;
	}
	if (hue < 1 / 2) {
		return q;
	}
	if (hue < 2 / 3) {
		return p + (q - p) * (2 / 3 - hue) * 6;
	}
	return p;
}

function fromHsl(hue: number, saturation: number, lightness: number): [number, number, number] {
	if (saturation === 0) {
		return [lightness, lightness, lightness];
	}
	const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
	const p = 2 * lightness - q;
	return [hueToChannel(p, q, hue + 1 / 3), hueToChannel(p, q, hue), hueToChannel(p, q, hue - 1 / 3)];
}

function toHex(channel: number): string {
	return Math.round(channel * 255)
		.toString(16)
		.padStart(2, "0");
}

/** The dark version of one color, given as #rgb, #rrggbb or one of the names above. */
export function darkenColor(color: string): string {
	const hex = color.startsWith("#") ? color : namedColors[color.toLowerCase()];
	if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
		throw new Error(`Can't darken the color ${color}`);
	}
	const digits = expandHex(hex);
	const [r, g, b] = [0, 2, 4].map((start) => Number.parseInt(digits.slice(start, start + 2), 16) / 255) as [
		number,
		number,
		number,
	];
	const [hue, saturation, lightness] = toHsl(r, g, b);
	const [dr, dg, db] = fromHsl(hue, saturation * keepSaturation, darkest + lightness * (lightest - darkest));
	return `#${toHex(dr)}${toHex(dg)}${toHex(db)}`;
}

/** Color attributes, with the color as a hex value or a plain name, in either kind of quotes. */
const colorAttribute = /\b(fill|stroke|stop-color|flood-color|color)=(["'])(#[0-9a-f]{3,6}|[a-z]+)\2/gi;

/** Values of those attributes that aren't colors to change. */
const leaveAlone = new Set(["none", "transparent", "currentcolor", "inherit"]);

/** The dark version of a background's SVG text: the same drawing with every color darkened. */
export function darkenSvg(svg: string): string {
	return svg.replace(colorAttribute, (match, name: string, quote: string, value: string) => {
		if (leaveAlone.has(value.toLowerCase())) {
			return match;
		}
		return `${name}=${quote}${darkenColor(value)}${quote}`;
	});
}
