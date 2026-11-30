// ./.lintstagedrc.mjs
import path from "node:path";

const quote = (p) => `"${p}"`;

const toRepoRelative = (filenames) => {
	return filenames.map((f) => path.relative(process.cwd(), f)).map((f) => f.split(path.sep).join("/"));
};

const isIgnored = (f) => {
	// Paths are repo-relative, so root-level folders have no leading slash
	const segments = f.split("/");

	return (
		f.includes("/sampleData/") ||
		f.includes("/.next/") ||
		f.includes("/dist/") ||
		f.includes("/build/") ||
		segments.includes(".claude") ||
		f.includes("/out/") ||
		f.includes("/coverage/")
	);
};

const biomeCheck = (filenames) => {
	const files = toRepoRelative(filenames)
		.filter((f) => {
			return !isIgnored(f);
		})
		.map(quote)
		.join(" ");

	if (!files) {
		return 'node -e "process.exit(0)"';
	}

	return `pnpm -w exec biome check --write --no-errors-on-unmatched --files-ignore-unknown=true --colors=off ${files}`;
};

const stagedFilesUnder = (filenames, prefix) => {
	return (
		toRepoRelative(filenames).filter((f) => {
			return !isIgnored(f) && f.startsWith(prefix);
		}).length > 0
	);
};

const apps = ["api", "extension"];

export default {
	// Typecheck each app that has staged TS/TSX files
	"**/*.{ts,tsx}": (filenames) => {
		const cmds = apps
			.filter((app) => {
				return stagedFilesUnder(filenames, `apps/${app}/`);
			})
			.map((app) => {
				return `pnpm -w exec tsc -p apps/${app}/tsconfig.json --noEmit`;
			});

		if (stagedFilesUnder(filenames, "packages/")) {
			cmds.push("pnpm -r typecheck");
		}

		if (cmds.length === 0) {
			cmds.push('node -e "process.exit(0)"');
		}

		return cmds;
	},

	// Format/lint staged files (skip generated output and sample data)
	"**/*.{js,jsx,mjs,ts,tsx,css,md,json}": biomeCheck,
};
