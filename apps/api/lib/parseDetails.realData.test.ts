// The match details parser run against real API-Football responses, saved in testData so these
// tests never spend the request quota. See testData/apiFootball/README.md for what each one shows.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { MatchEvent } from "@spurs-new-tab/api-types/matchDetails";
import type { MatchWithDetails, ThirdPartyEvent, ThirdPartyInjury } from "@t/thirdParty/matchDetails";
import { parseEvents, parseInjuries, sidesOf } from "./parseDetails.ts";

function saved<T>(name: string): T[] {
	const url = new URL(`../testData/apiFootball/${name}.json`, import.meta.url);
	return (JSON.parse(readFileSync(url, "utf8")) as { response: T[] }).response;
}

function eventsOf(fixtureId: number): MatchEvent[] {
	const [match] = saved<MatchWithDetails>(`fixture-${fixtureId}`);
	assert.ok(match);
	return parseEvents(match.events ?? [], match.lineups ?? [], sidesOf(match));
}

const subs = (events: MatchEvent[]) =>
	events.filter(({ kind }) => kind === "substitution").map(({ player, other }) => `${other} on for ${player}`);

const goals = (events: MatchEvent[], side: MatchEvent["side"]) =>
	events.filter((event) => event.side === side && ["goal", "ownGoal", "penalty"].includes(event.kind)).length;

describe("parseEvents with real matches", () => {
	describe("Tottenham 2-1 Liverpool, 30 September 2023", () => {
		const events = eventsOf(1035104);

		it("puts Matip's own goal on Spurs' side, as upstream does", () => {
			const ownGoal = events.find(({ kind }) => kind === "ownGoal");
			assert.deepEqual(ownGoal, {
				minute: 90,
				extra: 6,
				side: "home",
				kind: "ownGoal",
				player: "J. Matip",
				other: null,
				detail: "Own Goal",
			});
			assert.equal(goals(events, "home"), 2);
			assert.equal(goals(events, "away"), 1);
		});

		it("shows Jota's second booking once, not as a yellow and a red", () => {
			const jota = events
				.filter(({ player }) => player === "Diogo Jota")
				.map(({ minute, kind }) => `${minute} ${kind}`);
			assert.deepEqual(jota, ["68 yellowCard", "69 secondYellow"]);
		});

		it("keeps Curtis Jones' straight red after the VAR review", () => {
			const jones = events.filter(({ player }) => player === "Curtis Jones").map(({ kind }) => kind);
			assert.deepEqual(jones, ["var", "redCard"]);
		});

		it("names who came on in each substitution", () => {
			assert.deepEqual(subs(events), [
				"Diogo Jota on for C. Gakpo",
				"M. Solomon on for Son Heung-Min",
				"W. Endo on for L. Díaz",
				"I. Konaté on for J. Gomez",
				"T. Alexander-Arnold on for Mohamed Salah",
				"R. Gravenberch on for A. Mac Allister",
				"B. Davies on for D. Udogie",
				"O. Skipp on for P. Sarr",
				"P. Højbjerg on for Y. Bissouma",
				"A. Véliz on for J. Maddison",
			]);
		});

		it("lists events in match order", () => {
			const clock = events.map(({ minute, extra }) => minute * 100 + (extra ?? 0));
			assert.deepEqual(
				clock,
				[...clock].sort((a, b) => a - b),
			);
		});
	});

	describe("Southampton 3-3 Tottenham, 18 March 2023", () => {
		const events = eventsOf(868224);

		it("reads a substitute who is later taken off", () => {
			const spurs = subs(events.filter(({ side }) => side === "away"));
			assert.deepEqual(spurs, [
				"D. Kulusevski on for Richarlison",
				"I. Perišić on for B. Davies",
				"Emerson on for Pedro Porro",
				"P. Sarr on for D. Kulusevski",
			]);
		});

		it("adds up to the final score", () => {
			assert.equal(goals(events, "home"), 3);
			assert.equal(goals(events, "away"), 3);
		});
	});

	describe("Bayern München 4-3 Holstein Kiel, 1 February 2025", () => {
		const events = eventsOf(1224148);

		it("reads substitutions listed with the player coming on first", () => {
			assert.deepEqual(subs(events.filter(({ side }) => side === "home")), [
				"S. Gnabry on for M. Olise",
				"J. Palhinha on for A. Pavlovic",
				"L. Sane on for K. Coman",
				"T. Muller on for H. Kane",
				"A. Aznou on for R. Guerreiro",
			]);
		});
	});

	it("skips a VAR check upstream sent with no outcome", () => {
		// Manchester City v Crystal Palace, 30 October 2021, exactly as upstream sent it.
		const check: ThirdPartyEvent = {
			time: { elapsed: 45, extra: 3 },
			team: { id: 50, name: "Manchester City", logo: "" },
			player: { id: 622, name: "Aymeric Laporte" },
			assist: { id: null, name: null },
			type: "Var",
			detail: null,
			comments: null,
		};
		assert.deepEqual(parseEvents([check], [], { home: 50, away: 52 }), []);
	});
});

describe("parseInjuries with a real response", () => {
	// FC Porto and Napoli, 4 November 2026. Upstream sent every row twice.
	const rows = saved<ThirdPartyInjury>("injuries-1635656");
	const injuries = parseInjuries(rows, { home: 212, away: 492 });

	it("lists each player once", () => {
		assert.equal(rows.length, 34);
		assert.equal(injuries.length, 17);
		const keys = injuries.map(({ side, player }) => `${side}:${player}`);
		assert.equal(new Set(keys).size, keys.length);
	});

	it("keeps each player's status and reason", () => {
		assert.equal(injuries.filter(({ status }) => status === "out").length, 15);
		assert.deepEqual(
			injuries.find(({ player }) => player === "O. Pietuszewski"),
			{ side: "home", player: "O. Pietuszewski", status: "doubtful", reason: "Muscle Injury" },
		);
	});
});
