import type { BackgroundId } from "../../storage/backgrounds";

/**
 * The dark versions of the backgrounds in public/bg are the same drawings with their own dark
 * palettes: a dark ground with lighter marks where that reads better (light dots on Dots, a light
 * clock face on Clock), or deeper versions of the same colors where the pattern relies on them.
 *
 * Each palette maps a light color to its dark one. A key can name the attribute too
 * (`stop-color:#fff`) when one color plays two parts in a drawing. Every color a background uses
 * must be listed, even to keep it, so a new color can't slip into dark mode unchanged.
 *
 * `pnpm bg:dark` writes the results to public/bg/dark; a test checks they're up to date.
 */
export type Palette = Readonly<Record<string, string>>;

export const darkPalettes: Record<BackgroundId, Palette> = {
	// Yellow cheese to deep honey, keeping the light-to-dark order that gives it depth.
	cheese: {
		"#fa0": "#2e1d00",
		"#ffb100": "#352200",
		"#ffb800": "#3c2700",
		"#ffbf00": "#432c00",
		"#ffc500": "#4a3200",
		"#fc0": "#513802",
		"#ffd624": "#583e05",
		"#ffe038": "#5f4408",
		"#ffeb49": "#664a0b",
		"#fff558": "#6d500e",
		"#ff6": "#745611",
	},
	// A dark face with lighter blue rings.
	clock: {
		"#f0f0f0": "#10161d",
		"#3498db": "#5fb3ee",
	},
	// A dark ground with light lavender dots; the faint ground texture stays faint.
	dots: {
		"#fff": "#12171e",
		"#fafafa": "#151b23",
		"#f5f5f5": "#181e27",
		"#f0f0f0": "#1b222b",
		"#ebebeb": "#1e262f",
		"#e5e5e5": "#222a34",
		"#e0e0e0": "#252e39",
		"#524da1": "#b9b4ff",
	},
	// Night hills under a dark teal sky (the sky is the page color in bg.module.css).
	og: {
		"#a0e2db": "#1c4f55",
		"#cbf2f3": "#163f47",
		"#719d71": "#264630",
		"#7eb67e": "#2d5638",
		"#004d66": "#05212b",
	},
	// The ground runs from near black to deep teal; the faint triangles keep their greys, which
	// shade a dark ground the same way they shade a light one.
	prism: {
		"stop-color:#fff": "#0e1419",
		"#4fe": "#0b5552",
		"#fff": "#fff",
		"#ddd": "#ddd",
		"#aaa": "#aaa",
		"#999": "#999",
		"#666": "#666",
		"#444": "#444",
		"#222": "#222",
	},
	// Colored glows on a dark navy ground.
	rainbow: {
		"fill:#ff0": "#0d1120",
		"stop-color:#ff0": "#a38a00",
		"#ff8000": "#c25e00",
		"#00ff19": "#00a84a",
		"#90f": "#7a2ee6",
		red: "#c4162a",
		"#0cf": "#0099cc",
	},
	// Deep jewel tones in place of the pastels.
	scales: {
		"#fff": "#151b24",
		"#037b79": "#0d5f5d",
		"#92deba": "#1f6b52",
		"#ffffd8": "#4a4a26",
		"#caf2ff": "#1d4a5c",
		"#6fccff": "#1c5f8a",
		"#006eb4": "#0b3f66",
		"#53ac9a": "#1c5a4f",
		"#ceefc1": "#2f4d2a",
		"#9de0fe": "#235a75",
		"#3e9cda": "#185580",
		"#00789c": "#07445a",
	},
	// Deep blue squares; the black shadows stay as they are.
	triangle: {
		"#7ce": "#173847",
		"#65adca": "#1f4a5e",
	},
};

/** Color attributes, with the color as a hex value or a plain name, in either kind of quotes. */
const colorAttribute = /\b(fill|stroke|stop-color|flood-color|color)=(["'])(#[0-9a-f]{3,6}|[a-z]+)\2/gi;

/** Values of those attributes that aren't colors. */
const notColors = new Set(["none", "transparent", "currentcolor", "inherit"]);

/** The dark version of a background's SVG text: the same drawing with each color from its palette. */
export function darkenSvg(svg: string, palette: Palette): string {
	return svg.replace(colorAttribute, (match, name: string, quote: string, value: string) => {
		const color = value.toLowerCase();
		if (notColors.has(color)) {
			return match;
		}
		const dark = palette[`${name.toLowerCase()}:${color}`] ?? palette[color];
		if (dark === undefined) {
			throw new Error(`No dark color for ${name}="${value}"`);
		}
		return `${name}=${quote}${dark}${quote}`;
	});
}
