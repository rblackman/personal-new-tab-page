// Writes the two Markdown reports that the Store assets workflow posts to a pull request's Artifacts
// tab: "Store screenshots", with the store images attached, and "Browser checks", a summary of the
// results that test-results-reporter.mjs wrote. The publish job uploads them with gh pr-artifact.
//
// Reads from the environment:
//   RESULTS_FILE  JSON lines from test-results-reporter.mjs (a missing file is reported as such)
//   STORE_DIR     folder with the store PNGs from scripts/storeScreenshots.ts
//   OUT_DIR       folder to write store-screenshots.md, browser-checks.md and store/*.png into
//   HEAD_SHA      the pull request's head commit, shown in both reports
//   RUN_URL       this workflow run, where the zip downloads are
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

/** @param {string} name */
function required(name) {
	const value = process.env[name];
	if (!value) {
		console.error(`${name} isn't set.`);
		process.exit(1);
	}
	return value;
}

const resultsFile = required("RESULTS_FILE");
const storeDir = required("STORE_DIR");
const outDir = required("OUT_DIR");
const headSha = required("HEAD_SHA");
const runUrl = required("RUN_URL");
const shortSha = headSha.slice(0, 7);

/**
 * Reads a PNG's size from its header, or undefined when the file isn't a PNG.
 * @param {string} path
 */
function pngSize(path) {
	const header = readFileSync(path).subarray(0, 24);
	if (header.length < 24 || header.toString("ascii", 12, 16) !== "IHDR") {
		return undefined;
	}
	return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
}

/**
 * "01-new-tab-light.png" becomes "New tab light".
 * @param {string} file
 */
function titleFor(file) {
	const words = basename(file, ".png")
		.replace(/^\d+-/, "")
		.replace(/-\d+(x\d+)?$/, "")
		.replaceAll("-", " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Copies the store PNGs next to the report and writes store-screenshots.md. */
function writeStoreScreenshots() {
	const shots = existsSync(storeDir) ? readdirSync(storeDir).filter((file) => file.endsWith(".png")) : [];
	shots.sort();
	mkdirSync(join(outDir, "store"), { recursive: true });

	const lines = [
		"# Store screenshots",
		"",
		`The Chrome Web Store and Edge Add-ons images at \`${shortSha}\`, taken from the API's sample data.`,
		"",
	];
	if (shots.length === 0) {
		lines.push(`No screenshots were taken. The [workflow run](${runUrl}) log says why.`, "");
		writeFileSync(join(outDir, "store-screenshots.md"), lines.join("\n"));
		return 0;
	}
	for (const file of shots) {
		copyFileSync(join(storeDir, file), join(outDir, "store", file));
		const size = pngSize(join(storeDir, file));
		const title = titleFor(file);
		lines.push(`## ${title}${size ? ` (${size.width}×${size.height})` : ""}`, "", `![${title}](store/${file})`, "");
	}
	lines.push(`The same PNGs are in the \`store-assets\` download on the [workflow run](${runUrl}).`, "");
	writeFileSync(join(outDir, "store-screenshots.md"), lines.join("\n"));
	return shots.length;
}

/**
 * @typedef {object} Result
 * @property {"pass" | "fail"} event
 * @property {string} name
 * @property {number} nesting
 * @property {string | undefined} file
 * @property {"suite" | "test"} kind
 * @property {boolean} skipped
 * @property {string | undefined} message
 */

/** @param {string} path */
function readResults(path) {
	/** @type {Result[]} */
	const results = [];
	/** @type {Record<string, number> | undefined} */
	let counts;
	for (const line of readFileSync(path, "utf8").split("\n")) {
		if (line.trim() === "") {
			continue;
		}
		const entry = JSON.parse(line);
		if (entry.event === "summary") {
			counts = entry.counts;
		} else {
			results.push(entry);
		}
	}
	return { results, counts };
}

/**
 * Gives each test its suite names. node:test reports a suite after the tests inside it, so a suite
 * claims the tests reported since its last sibling, which are the deeper ones at the end of the list.
 * @param {Result[]} results
 */
function testsWithPaths(results) {
	/** @type {{ result: Result; level: number; path: string[] }[]} */
	const tests = [];
	/** @type {{ result: Result; level: number; path: string[] }[]} */
	const open = [];
	for (const result of results) {
		if (result.kind === "suite") {
			// Tests stay on the stack after a suite claims them, so the suite around it claims them too.
			for (let index = open.length - 1; index >= 0; index -= 1) {
				const child = open[index];
				if (!child || child.level <= result.nesting || child.result.file !== result.file) {
					break;
				}
				child.path.unshift(result.name);
				child.level = result.nesting;
			}
		} else {
			const test = { result, level: result.nesting, path: [result.name] };
			tests.push(test);
			open.push(test);
		}
	}
	return tests;
}

/** @param {string} text */
function fenced(text) {
	const lines = text.replaceAll("~~~", "~ ~ ~").trimEnd().split("\n");
	const shown = lines.slice(0, 12);
	if (lines.length > shown.length) {
		shown.push(`… ${lines.length - shown.length} more lines in the run log`);
	}
	return ["~~~text", ...shown, "~~~"].join("\n");
}

/** @param {string} text */
function cell(text) {
	return text.replaceAll("|", "\\|").replaceAll("\n", " ");
}

/** Writes browser-checks.md from the reporter's results. */
function writeBrowserChecks() {
	const lines = ["# Browser checks", ""];
	if (!existsSync(resultsFile)) {
		lines.push(
			`The browser checks didn't report any results for \`${shortSha}\`, so they probably didn't start.`,
			`The [workflow run](${runUrl}) log says why.`,
			"",
		);
		writeFileSync(join(outDir, "browser-checks.md"), lines.join("\n"));
		return;
	}

	const { results, counts } = readResults(resultsFile);
	const tests = testsWithPaths(results);
	const failed = tests.filter((test) => test.result.event === "fail");
	const skipped = tests.filter((test) => test.result.skipped);
	const passed = tests.length - failed.length - skipped.length;
	const failedCount = counts?.failed ?? failed.length;
	const cancelled = counts?.cancelled ?? 0;

	const parts = [`${passed} passed`];
	if (failedCount > 0) {
		parts.unshift(`${failedCount} failed`);
	}
	if (skipped.length > 0) {
		parts.push(`${skipped.length} skipped`);
	}
	if (cancelled > 0) {
		parts.push(`${cancelled} cancelled`);
	}
	const verdict = failedCount > 0 || cancelled > 0 ? "❌" : "✅";
	lines.push(`${verdict} **${parts.join(", ")}** at \`${shortSha}\`, in Chromium against the API's sample data.`, "");

	/** @param {{ result: Result; path: string[] }} test */
	const label = (test) =>
		[test.result.file ? basename(test.result.file) : undefined, ...test.path].filter(Boolean).join(" › ");

	if (failed.length > 0) {
		lines.push("## Failed", "");
		for (const test of failed) {
			lines.push(`**${label(test)}**`, "");
			if (test.result.message) {
				lines.push(fenced(test.result.message), "");
			}
		}
	}

	/** @type {Map<string, { passed: number; failed: number; skipped: number }>} */
	const byFile = new Map();
	for (const test of tests) {
		const file = test.result.file ? basename(test.result.file) : "(no file)";
		const row = byFile.get(file) ?? { passed: 0, failed: 0, skipped: 0 };
		if (test.result.event === "fail") {
			row.failed += 1;
		} else if (test.result.skipped) {
			row.skipped += 1;
		} else {
			row.passed += 1;
		}
		byFile.set(file, row);
	}
	lines.push("| File | Passed | Failed | Skipped |", "| --- | ---: | ---: | ---: |");
	for (const [file, row] of byFile) {
		lines.push(`| ${cell(file)} | ${row.passed} | ${row.failed} | ${row.skipped} |`);
	}
	lines.push("", "<details>", "<summary>Every check</summary>", "");
	for (const test of tests) {
		const mark = test.result.event === "fail" ? "❌" : test.result.skipped ? "⏭️" : "✅";
		lines.push(`- ${mark} ${cell(label(test))}`);
	}
	lines.push(
		"",
		"</details>",
		"",
		`Pictures of each layout the checks looked at are in the \`browser-checks\` download on the [run](${runUrl}).`,
		"",
	);
	writeFileSync(join(outDir, "browser-checks.md"), lines.join("\n"));
}

mkdirSync(outDir, { recursive: true });
const shotCount = writeStoreScreenshots();
writeBrowserChecks();
console.log(`Wrote the PR artifact reports to ${outDir} with ${shotCount} store images.`);
