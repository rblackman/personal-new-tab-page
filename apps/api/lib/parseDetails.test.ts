import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ThirdPartyEvent, ThirdPartyLineup, ThirdPartyTeamStatistics } from "@t/thirdParty/matchDetails";
import { parseEvents, parseInjuries, parseLineup, parseStats } from "./parseDetails.ts";

const sides = { home: 47, away: 42 };
const team = (id: number) => ({ id, name: `Team ${id}`, logo: "" });

function event(partial: Partial<ThirdPartyEvent> & Pick<ThirdPartyEvent, "type" | "detail">): ThirdPartyEvent {
	return {
		time: { elapsed: 10, extra: null },
		team: team(47),
		player: { id: 1, name: "A" },
		assist: { id: null, name: null },
		comments: null,
		...partial,
	};
}

const lineup: ThirdPartyLineup = {
	team: team(47),
	coach: { id: 9, name: "Coach" },
	formation: "4-2-3-1",
	startXI: [{ player: { id: 1, name: "Starter", number: 10, pos: "F", grid: null } }],
	substitutes: [{ player: { id: 2, name: "Bench", number: 20, pos: "F", grid: null } }],
};

describe("parseEvents", () => {
	it("names each kind of goal and card", () => {
		const events = parseEvents(
			[
				event({ type: "Goal", detail: "Normal Goal" }),
				event({ type: "Goal", detail: "Own Goal" }),
				event({ type: "Goal", detail: "Penalty" }),
				event({ type: "Goal", detail: "Missed Penalty" }),
				event({ type: "Card", detail: "Yellow Card" }),
				event({ type: "Card", detail: "Second Yellow card" }),
				event({ type: "Card", detail: "Red Card" }),
				event({ type: "Var", detail: "Goal cancelled" }),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ kind }) => kind),
			["goal", "ownGoal", "penalty", "missedPenalty", "yellowCard", "secondYellow", "redCard", "var"],
		);
	});

	it("puts each event on its team's side and drops other teams", () => {
		const events = parseEvents(
			[
				event({ type: "Goal", detail: "Normal Goal", team: team(42) }),
				event({ type: "Goal", detail: "Normal Goal", team: team(99) }),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ side }) => side),
			["away"],
		);
	});

	it("leaves out a penalty shootout", () => {
		const events = parseEvents([event({ type: "Goal", detail: "Penalty", comments: "Penalty Shootout" })], [], sides);
		assert.equal(events.length, 0);
	});

	it("works out who came on from the lineup, whichever order upstream used", () => {
		const offFirst = event({
			type: "subst",
			detail: "Substitution 1",
			player: { id: 1, name: "Starter" },
			assist: { id: 2, name: "Bench" },
		});
		const onFirst = event({
			type: "subst",
			detail: "Substitution 1",
			player: { id: 2, name: "Bench" },
			assist: { id: 1, name: "Starter" },
		});
		for (const sub of [offFirst, onFirst]) {
			const [parsed] = parseEvents([sub], [lineup], sides);
			assert.equal(parsed?.player, "Starter");
			assert.equal(parsed?.other, "Bench");
		}
	});

	it("matches a player the event names without an id", () => {
		const sub = event({
			type: "subst",
			detail: "Substitution 1",
			player: { id: 2, name: "Bench" },
			assist: { id: null, name: "Starter" },
		});
		const [parsed] = parseEvents([sub], [lineup], sides);
		assert.equal(parsed?.player, "Starter");
		assert.equal(parsed?.other, "Bench");
	});

	it("pairs a second booking only with the same team's yellow cards", () => {
		const gabriel = { id: null, name: "Gabriel" };
		const events = parseEvents(
			[
				event({ type: "Card", detail: "Yellow Card", player: gabriel, time: { elapsed: 10, extra: null } }),
				event({
					type: "Card",
					detail: "Yellow Card",
					player: gabriel,
					team: team(42),
					time: { elapsed: 20, extra: null },
				}),
				event({
					type: "Card",
					detail: "Red Card",
					player: gabriel,
					team: team(42),
					time: { elapsed: 20, extra: null },
				}),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ side, kind }) => `${side} ${kind}`),
			["home yellowCard", "away yellowCard", "away redCard"],
		);
	});

	it("pairs a second booking when one of its cards names the player without an id", () => {
		const withId = { id: 1, name: "Booked" };
		const withoutId = { id: null, name: "Booked" };
		const events = parseEvents(
			[
				event({ type: "Card", detail: "Yellow Card", player: withId, time: { elapsed: 10, extra: null } }),
				event({ type: "Card", detail: "Yellow Card", player: withoutId, time: { elapsed: 60, extra: null } }),
				event({ type: "Card", detail: "Red Card", player: withId, time: { elapsed: 60, extra: null } }),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ minute, kind }) => `${minute} ${kind}`),
			["10 yellowCard", "60 secondYellow"],
		);
	});

	it("shows a yellow and a red at the same minute after an earlier yellow as one second yellow", () => {
		const events = parseEvents(
			[
				event({ type: "Card", detail: "Yellow Card", time: { elapsed: 10, extra: null } }),
				event({ type: "Card", detail: "Yellow Card", time: { elapsed: 60, extra: null } }),
				event({ type: "Card", detail: "Red Card", time: { elapsed: 60, extra: null } }),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ minute, kind }) => `${minute} ${kind}`),
			["10 yellowCard", "60 secondYellow"],
		);
	});

	it("sorts by minute, then stoppage time", () => {
		const events = parseEvents(
			[
				event({ type: "Goal", detail: "Normal Goal", time: { elapsed: 90, extra: 3 } }),
				event({ type: "Goal", detail: "Normal Goal", time: { elapsed: 45, extra: 1 } }),
				event({ type: "Goal", detail: "Normal Goal", time: { elapsed: 90, extra: 1 } }),
			],
			[],
			sides,
		);
		assert.deepEqual(
			events.map(({ minute, extra }) => `${minute}+${extra}`),
			["45+1", "90+1", "90+3"],
		);
	});
});

describe("parseStats", () => {
	const stats: ThirdPartyTeamStatistics[] = [
		{
			team: team(47),
			statistics: [
				{ type: "Ball Possession", value: "60%" },
				{ type: "Total Shots", value: 12 },
				{ type: "Offsides", value: null },
				{ type: "Throw-ins", value: 20 },
			],
		},
		{
			team: team(42),
			statistics: [
				{ type: "Ball Possession", value: "40%" },
				{ type: "Total Shots", value: null },
				{ type: "Offsides", value: null },
			],
		},
	];

	it("keeps the shown stats in order, with a share for the bar", () => {
		const parsed = parseStats(stats, sides);
		assert.deepEqual(parsed, [
			{ label: "Possession", home: "60%", away: "40%", homeShare: 0.6 },
			{ label: "Shots", home: "12", away: "0", homeShare: 1 },
		]);
	});
});

describe("parseLineup", () => {
	it("adds ratings and the captain from the player stats", () => {
		const parsed = parseLineup(lineup, {
			team: team(47),
			players: [{ player: { id: 1, name: "Starter" }, statistics: [{ games: { rating: "7.4", captain: true } }] }],
		});
		assert.deepEqual(parsed?.startXI[0], { number: 10, name: "Starter", position: "F", rating: 7.4, captain: true });
		assert.equal(parsed?.substitutes[0]?.rating, null);
		assert.equal(parsed?.formation, "4-2-3-1");
	});

	it("is null before the lineup is out", () => {
		assert.equal(parseLineup({ ...lineup, startXI: [] }, undefined), null);
	});
});

describe("parseInjuries", () => {
	it("marks doubts and drops other teams", () => {
		const parsed = parseInjuries(
			[
				{ player: { id: 1, name: "Out", type: "Missing Fixture", reason: "Knee Injury" }, team: team(47) },
				{ player: { id: 2, name: "Doubt", type: "Questionable", reason: null }, team: team(42) },
				{ player: { id: 3, name: "Other", type: "Missing Fixture", reason: null }, team: team(99) },
			],
			sides,
		);
		assert.deepEqual(parsed, [
			{ side: "home", player: "Out", status: "out", reason: "Knee Injury" },
			{ side: "away", player: "Doubt", status: "doubtful", reason: null },
		]);
	});

	it("lists a player once, out if any row says so", () => {
		const parsed = parseInjuries(
			[
				{ player: { id: 1, name: "Twice", type: "Questionable", reason: "Knock" }, team: team(47) },
				{ player: { id: 1, name: "Twice", type: "Missing Fixture", reason: "Knee Injury" }, team: team(47) },
				{ player: { id: 1, name: "Twice", type: "Questionable", reason: "Knock" }, team: team(47) },
			],
			sides,
		);
		assert.deepEqual(parsed, [{ side: "home", player: "Twice", status: "out", reason: "Knee Injury" }]);
	});

	it("lists a player once when only some of their rows have an id", () => {
		const parsed = parseInjuries(
			[
				{ player: { id: null, name: "Player", type: "Questionable", reason: "Knock" }, team: team(47) },
				{ player: { id: 1, name: "Player", type: "Missing Fixture", reason: "Knee Injury" }, team: team(47) },
				{ player: { id: 1, name: "P. Layer", type: "Missing Fixture", reason: "Knee Injury" }, team: team(47) },
				{ player: { id: 2, name: "Player", type: "Questionable", reason: "Knock" }, team: team(42) },
			],
			sides,
		);
		assert.deepEqual(parsed, [
			{ side: "home", player: "Player", status: "out", reason: "Knee Injury" },
			{ side: "away", player: "Player", status: "doubtful", reason: "Knock" },
		]);
	});
});
