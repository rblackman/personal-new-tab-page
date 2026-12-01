// Made-up match details for local runs and CI builds with USE_SAMPLE_DATA. The players are
// placeholders, so nothing here reads as a real match report.
import type Match from "@t/thirdParty/match";
import type { MatchWithDetails, ThirdPartyInjury, ThirdPartyLineupPlayer } from "@t/thirdParty/matchDetails";

const positions = ["G", "D", "D", "D", "D", "M", "M", "M", "F", "F", "F"];

function squad(teamId: number, label: string, start: number, count: number): ThirdPartyLineupPlayer[] {
	return Array.from({ length: count }, (_, i) => ({
		player: {
			id: teamId * 100 + start + i,
			name: `${label} player ${start + i}`,
			number: start + i,
			pos: positions[i] ?? "M",
			grid: null,
		},
	}));
}

export function sampleDetails(match: Match): MatchWithDetails {
	const { home, away } = match.teams;
	const homeXI = squad(home.id, "Home", 1, 11);
	const awayXI = squad(away.id, "Away", 1, 11);
	const homeBench = squad(home.id, "Home", 12, 7);
	const awayBench = squad(away.id, "Away", 12, 7);
	const ref = (team: typeof home) => ({ id: team.id, name: team.name, logo: team.logo });
	const person = (p: ThirdPartyLineupPlayer) => ({ id: p.player.id, name: p.player.name });
	const nobody = { id: null, name: null };
	const homeGoals = match.goals.home ?? 0;
	const awayGoals = match.goals.away ?? 0;

	const goals = [
		...Array.from({ length: homeGoals }, (_, i) => ({ team: home, scorer: homeXI[10 - (i % 3)], minute: 12 + i * 21 })),
		...Array.from({ length: awayGoals }, (_, i) => ({ team: away, scorer: awayXI[10 - (i % 3)], minute: 27 + i * 19 })),
	];

	return {
		...match,
		events: [
			...goals.map(({ team, scorer, minute }) => ({
				time: { elapsed: minute, extra: null },
				team: ref(team),
				player: scorer ? person(scorer) : nobody,
				assist: nobody,
				type: "Goal",
				detail: "Normal Goal",
				comments: null,
			})),
			{
				time: { elapsed: 38, extra: null },
				team: ref(away),
				player: awayXI[4] ? person(awayXI[4]) : nobody,
				assist: nobody,
				type: "Card",
				detail: "Yellow Card",
				comments: null,
			},
			{
				time: { elapsed: 64, extra: null },
				team: ref(home),
				player: homeXI[8] ? person(homeXI[8]) : nobody,
				assist: homeBench[3] ? person(homeBench[3]) : nobody,
				type: "subst",
				detail: "Substitution 1",
				comments: null,
			},
		],
		lineups: [
			{ team: ref(home), coach: { id: null, name: "Home coach" }, formation: "4-3-3", startXI: homeXI, substitutes: homeBench },
			{ team: ref(away), coach: { id: null, name: "Away coach" }, formation: "4-3-3", startXI: awayXI, substitutes: awayBench },
		],
		statistics: [
			{
				team: ref(home),
				statistics: [
					{ type: "Ball Possession", value: "58%" },
					{ type: "Total Shots", value: 14 },
					{ type: "Shots on Goal", value: 6 },
					{ type: "Corner Kicks", value: 7 },
					{ type: "Fouls", value: 9 },
				],
			},
			{
				team: ref(away),
				statistics: [
					{ type: "Ball Possession", value: "42%" },
					{ type: "Total Shots", value: 9 },
					{ type: "Shots on Goal", value: 3 },
					{ type: "Corner Kicks", value: 4 },
					{ type: "Fouls", value: 12 },
				],
			},
		],
		players: [],
	};
}

export function sampleInjuries(match: Match): ThirdPartyInjury[] {
	const { home, away } = match.teams;
	return [
		{
			player: { id: null, name: "Home player 5", type: "Missing Fixture", reason: "Knee Injury" },
			team: { id: home.id, name: home.name, logo: home.logo },
		},
		{
			player: { id: null, name: "Away player 9", type: "Questionable", reason: "Illness" },
			team: { id: away.id, name: away.name, logo: away.logo },
		},
	];
}
