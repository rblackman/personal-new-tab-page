// Writes the two reports that the Store assets workflow posts to a pull request's Artifacts tab:
// "Store screenshots", an HTML page with the store images in it, and "Browser checks", a Markdown
// summary of the results that test-results-reporter.mjs wrote. The publish job posts them.
//
// Reads from the environment:
//   RESULTS_FILE  JSON lines from test-results-reporter.mjs (a missing file is reported as such)
//   STORE_DIR     folder with the store PNGs from scripts/storeScreenshots.ts
//   OUT_DIR       folder to write store-screenshots.html and browser-checks.md into
//   HEAD_SHA      the pull request's head commit, shown in both reports
//   RUN_URL       this workflow run, where the zip downloads are
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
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

/** @param {string} text */
function escapeHtml(text) {
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Writes store-screenshots.html, a page with the store PNGs inside it as data URLs. An HTML artifact
 * needs nothing but pull-requests: write, where Markdown with attached images also needs
 * contents: write.
 */
function writeStoreScreenshots() {
	const shots = existsSync(storeDir) ? readdirSync(storeDir).filter((file) => file.endsWith(".png")) : [];
	shots.sort();

	const figures = shots.map((file) => {
		const path = join(storeDir, file);
		const size = pngSize(path);
		const title = escapeHtml(titleFor(file));
		const caption = size ? `${title} <span>${size.width}×${size.height}</span>` : title;
		const dimensions = size ? ` width="${size.width}" height="${size.height}"` : "";
		const src = `data:image/png;base64,${readFileSync(path).toString("base64")}`;
		const image = `<img src="${src}" alt="${title}"${dimensions}>`;
		return `<figure><figcaption>${caption}</figcaption>${image}</figure>`;
	});
	const run = `<a href="${escapeHtml(runUrl)}">workflow run</a>`;
	const body =
		figures.length > 0
			? [...figures, `<p>The same PNGs are in the <code>store-assets</code> download on the ${run}.</p>`].join("\n")
			: `<p>No screenshots were taken. The ${run} log says why.</p>`;
	const intro = `The Chrome Web Store and Edge Add-ons images at <code>${escapeHtml(shortSha)}</code>`;

	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Store screenshots</title>
<style>
:root { color-scheme: light dark; font-family: system-ui, sans-serif; line-height: 1.5; }
body { margin: 0 auto; max-width: 1312px; padding: 16px; }
h1 { font-size: 1.4rem; margin: 0 0 4px; }
figure { margin: 24px 0; }
figcaption { font-weight: 600; margin-bottom: 8px; }
figcaption span { font-weight: 400; opacity: 0.7; margin-left: 8px; }
img { border: 1px solid color-mix(in srgb, currentColor 20%, transparent); height: auto; max-width: 100%; }
</style>
</head>
<body>
<h1>Store screenshots</h1>
<p>${intro}, taken from the API's sample data.</p>
${body}
</body>
</html>
`;
	writeFileSync(join(outDir, "store-screenshots.html"), html);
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
	const lines = readFileSync(path, "utf8").split("\n");
	// The reporter ends every record with a newline, so text after the last one is a record that a
	// stopped run left half written. Dropping it keeps the finished checks and the incomplete warning.
	lines.pop();
	for (const line of lines) {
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
 * Gives each test and suite its outer suite names. node:test reports a suite after the items inside it,
 * so a suite claims the items reported since its last sibling, which are the deeper ones at the end.
 * @param {Result[]} results
 */
function withPaths(results) {
	/** @type {{ result: Result; level: number; path: string[] }[]} */
	const items = [];
	for (const result of results) {
		if (result.kind === "suite") {
			// Items stay on the list after a suite claims them, so the suite around it claims them too.
			for (let index = items.length - 1; index >= 0; index -= 1) {
				const child = items[index];
				if (!child || child.level <= result.nesting || child.result.file !== result.file) {
					break;
				}
				child.path.unshift(result.name);
				child.level = result.nesting;
			}
		}
		items.push({ result, level: result.nesting, path: [result.name] });
	}
	return {
		tests: items.filter((item) => item.result.kind !== "suite"),
		failedSuites: items.filter((item) => item.result.kind === "suite" && item.result.event === "fail"),
	};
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
	const { tests, failedSuites } = withPaths(results);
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
	// The reporter writes the counts only when the run finishes, so without them the results are partial.
	const finished = counts !== undefined;
	const verdict = failedCount > 0 || cancelled > 0 || failedSuites.length > 0 ? "❌" : finished ? "✅" : "⚠️";
	lines.push(`${verdict} **${parts.join(", ")}** at \`${shortSha}\`, in Chromium against the API's sample data.`, "");
	if (!finished) {
		lines.push(
			"The checks stopped before they finished, so these results are incomplete.",
			`The [workflow run](${runUrl}) log says why.`,
			"",
		);
	}

	/** @param {{ result: Result; path: string[] }} test */
	const label = (test) =>
		[test.result.file ? basename(test.result.file) : undefined, ...test.path].filter(Boolean).join(" › ");

	// A suite fails on its own when a hook throws, such as the browser failing to start. Its tests then
	// only say they were cancelled, so the suite's message is the one worth reading.
	const failures = [...failedSuites.filter((suite) => suite.result.message), ...failed];
	if (failures.length > 0) {
		lines.push("## Failed", "");
		for (const test of failures) {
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
