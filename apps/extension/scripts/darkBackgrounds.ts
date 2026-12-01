// Writes public/bg/dark/<id>.svg from each background in public/bg, using its palette in
// src/components/bg/darken.ts. Run it with `pnpm bg:dark` after adding or changing a background.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { darkenSvg, darkPalettes } from "../src/components/bg/darken.ts";
import { backgroundIds } from "../src/storage/backgrounds.ts";

const lightDir = new URL("../public/bg/", import.meta.url);
const darkDir = new URL("dark/", lightDir);

mkdirSync(darkDir, { recursive: true });
for (const id of backgroundIds) {
	const name = `${id}.svg`;
	writeFileSync(new URL(name, darkDir), darkenSvg(readFileSync(new URL(name, lightDir), "utf8"), darkPalettes[id]));
	console.log(`Wrote public/bg/dark/${name}`);
}
