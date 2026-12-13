import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appendCall, callLogLength, pathOf, summarizeCalls, type UpstreamCall } from "./callLog.ts";

const now = Date.parse("2026-12-13T12:00:00Z");
const hour = 60 * 60 * 1000;

function call(hoursAgo: number, endpoint: string): UpstreamCall {
	return { at: new Date(now - hoursAgo * hour).toISOString(), endpoint, status: 200, remaining: 50 };
}

describe("appendCall", () => {
	it("puts the newest call first", () => {
		const log = appendCall([call(2, "/v3/standings?season=2026&league=39")], call(1, "/v3/fixtures?team=47"));
		assert.deepEqual(
			log.map(({ endpoint }) => endpoint),
			["/v3/fixtures?team=47", "/v3/standings?season=2026&league=39"],
		);
	});

	it("keeps at most callLogLength calls", () => {
		let log: UpstreamCall[] = [];
		for (let index = 0; index < callLogLength + 5; index++) {
			log = appendCall(log, call(0, `/v3/fixtures?id=${index}`));
		}
		assert.equal(log.length, callLogLength);
		assert.equal(log[0]?.endpoint, `/v3/fixtures?id=${callLogLength + 4}`);
	});
});

describe("pathOf", () => {
	it("drops the query", () => {
		assert.equal(pathOf("/v3/fixtures?team=47&season=2026"), "/v3/fixtures");
		assert.equal(pathOf("/v3/standings"), "/v3/standings");
	});
});

describe("summarizeCalls", () => {
	it("counts only the last 24 hours, by path", () => {
		const log = [
			call(1, "/v3/fixtures?team=47&season=2026"),
			call(2, "/v3/standings?season=2026&league=39"),
			call(3, "/v3/fixtures?team=47&season=2026"),
			call(30, "/v3/fixtures?team=47&season=2026"),
		];
		const summary = summarizeCalls(log, now);
		assert.equal(summary.last24Hours, 3);
		assert.deepEqual(summary.byPath, { "/v3/fixtures": 2, "/v3/standings": 1 });
	});

	it("lists the newest calls, up to the count asked for", () => {
		const log = [call(1, "/v3/a"), call(2, "/v3/b"), call(3, "/v3/c")];
		assert.deepEqual(
			summarizeCalls(log, now, 2).recent.map(({ endpoint }) => endpoint),
			["/v3/a", "/v3/b"],
		);
	});

	it("ignores entries with an unreadable time", () => {
		const log = [{ at: "not a date", endpoint: "/v3/a", status: 200, remaining: null }];
		assert.equal(summarizeCalls(log, now).last24Hours, 0);
	});
});
