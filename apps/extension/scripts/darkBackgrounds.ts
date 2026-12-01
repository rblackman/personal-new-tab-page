// Writes public/bg/dark/<id>.svg from each background in public/bg. Run it with `pnpm bg:dark`
// after adding or changing a background.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { darkenSvg } from "../src/components/bg/darken.ts";

const lightDir = new URL("../public/bg/", import.meta.url);
const darkDir = new URL("dark/", lightDir);

mkdirSync(darkDir, { recursive: true });
for (const name of readdirSync(lightDir)) {
	if (!name.endsWith(".svg")) {
		continue;
	}
	writeFileSync(new URL(name, darkDir), darkenSvg(readFileSync(new URL(name, lightDir), "utf8")));
	console.log(`Wrote public/bg/dark/${name}`);
}
