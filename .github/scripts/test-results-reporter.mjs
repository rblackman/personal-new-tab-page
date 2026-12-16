// A node:test reporter that writes one JSON line per finished test, suite and summary, for
// pr-artifacts.mjs to turn into the browser check summary. The Store assets workflow adds it next to
// the usual spec reporter through NODE_OPTIONS, so the package script and the log stay as they are.

/**
 * @param {unknown} error
 * @returns {string | undefined}
 */
function messageOf(error) {
	if (!(error instanceof Error)) {
		return undefined;
	}
	// node:test wraps a failed assertion in an error whose cause is the assertion itself.
	const cause = error.cause instanceof Error ? error.cause : error;
	return cause.message;
}

/**
 * @typedef {object} TestEventData
 * @property {string} [name]
 * @property {number} [nesting]
 * @property {string} [file]
 * @property {boolean | string} [skip]
 * @property {boolean | string} [todo]
 * @property {{ type?: string; duration_ms?: number; error?: unknown }} [details]
 * @property {Record<string, number>} [counts]
 */

/** @param {AsyncIterable<{ type: string; data: TestEventData }>} source */
export default async function* testResults(source) {
	for await (const event of source) {
		const { type, data } = event;
		if (type === "test:pass" || type === "test:fail") {
			yield `${JSON.stringify({
				event: type === "test:pass" ? "pass" : "fail",
				name: data.name,
				nesting: data.nesting,
				file: data.file,
				kind: data.details?.type === "suite" ? "suite" : "test",
				skipped: Boolean(data.skip || data.todo),
				durationMs: data.details?.duration_ms,
				message: type === "test:fail" ? messageOf(data.details?.error) : undefined,
			})}\n`;
		} else if (type === "test:summary" && data.file === undefined) {
			yield `${JSON.stringify({ event: "summary", counts: data.counts })}\n`;
		}
	}
}
