// Turns API-Football's match details into the shape the extension shows. Kept free of
// server-only imports and path aliases so `node --test` can run it directly.
import type {
	Injury,
	Lineup,
	LineupPlayer,
	MatchEvent,
	MatchEventKind,
	MatchStat,
	Side,
} from "@spurs-new-tab/api-types/matchDetails";
import type {
	MatchWithDetails,
	ThirdPartyEvent,
	ThirdPartyInjury,
	ThirdPartyLineup,
	ThirdPartyLineupPlayer,
	ThirdPartyTeamPlayers,
} from "../types/thirdParty/matchDetails.ts";
import decodeEntities, { decodeName } from "./decodeEntities.ts";

/** The stats shown, in this order, with the labels the dialog uses. Others are left out. */
const shownStats: { type: string; label: string }[] = [
	{ type: "Ball Possession", label: "Possession" },
	{ type: "expected_goals", label: "Expected goals" },
	{ type: "Total Shots", label: "Shots" },
	{ type: "Shots on Goal", label: "Shots on target" },
	{ type: "Corner Kicks", label: "Corners" },
	{ type: "Goalkeeper Saves", label: "Saves" },
	{ type: "Passes %", label: "Pass accuracy" },
	{ type: "Fouls", label: "Fouls" },
	{ type: "Offsides", label: "Offsides" },
];

type Sides = { home: number; away: number };

function sideOf(teamId: number, sides: Sides): Side | null {
	if (teamId === sides.home) {
		return "home";
	}
	if (teamId === sides.away) {
		return "away";
	}
	return null;
}

function eventKind(event: ThirdPartyEvent): MatchEventKind | null {
	const type = event.type.toLowerCase();
	const detail = (event.detail ?? "").toLowerCase();

	if (type === "goal") {
		if (detail === "own goal") {
			return "ownGoal";
		}
		if (detail === "missed penalty") {
			return "missedPenalty";
		}
		if (detail === "penalty") {
			return "penalty";
		}
		return "goal";
	}
	if (type === "card") {
		if (detail.startsWith("second yellow")) {
			return "secondYellow";
		}
		if (detail.startsWith("red")) {
			return "redCard";
		}
		return "yellowCard";
	}
	if (type === "subst") {
		return "substitution";
	}
	// A VAR check with no outcome recorded has nothing to show.
	if (type === "var" && detail !== "") {
		return "var";
	}
	return null;
}

function playerKey(id: number | null, name: string | null): string | null {
	if (id !== null) {
		return `id:${id}`;
	}
	return name === null ? null : `name:${name}`;
}

function sameTime(a: ThirdPartyEvent, b: ThirdPartyEvent): boolean {
	return a.time.elapsed === b.time.elapsed && (a.time.extra ?? 0) === (b.time.extra ?? 0);
}

/**
 * Upstream sends a second booking as a yellow card and a red card at the same minute, with no
 * "second yellow" of its own. Finds those pairs, so each is shown once as a second yellow: the
 * red cards to relabel and the yellow cards to drop.
 */
function secondBookings(events: ThirdPartyEvent[]): { reds: Set<ThirdPartyEvent>; yellows: Set<ThirdPartyEvent> } {
	const reds = new Set<ThirdPartyEvent>();
	const yellows = new Set<ThirdPartyEvent>();
	const cards = events.filter((event) => event.type.toLowerCase() === "card");

	for (const red of cards) {
		const key = playerKey(red.player.id, red.player.name);
		if (key === null || eventKind(red) !== "redCard") {
			continue;
		}
		// Names stand in for missing ids and can repeat across teams, so only the same team counts.
		const booked = cards.filter(
			(card) =>
				eventKind(card) === "yellowCard" &&
				card.team.id === red.team.id &&
				playerKey(card.player.id, card.player.name) === key,
		);
		const second = booked.find((card) => sameTime(card, red));
		if (second && booked.length >= 2) {
			reds.add(red);
			yellows.add(second);
		}
	}

	return { reds, yellows };
}

type Person = { id: number | null; name: string | null };

/** By id when both have one, as upstream's events can leave it out; otherwise by name. */
function samePerson(a: Person, b: Person): boolean {
	if (a.id !== null && b.id !== null) {
		return a.id === b.id;
	}
	return a.name !== null && a.name === b.name;
}

/** Who is on the pitch for one team, and who on the bench hasn't come on yet. */
type Squad = { pitch: Person[]; bench: Person[] };

function startingSquads(lineups: ThirdPartyLineup[]): Map<number, Squad> {
	const squads = new Map<number, Squad>();
	const people = (players: ThirdPartyLineupPlayer[]) =>
		players.map(({ player }) => ({ id: player.id, name: player.name }));
	for (const { team, startXI, substitutes } of lineups) {
		squads.set(team.id, { pitch: people(startXI), bench: people(substitutes) });
	}
	return squads;
}

function takeFrom(people: Person[], person: Person): Person | undefined {
	const index = people.findIndex((other) => samePerson(other, person));
	return index === -1 ? undefined : people.splice(index, 1)[0];
}

/**
 * Upstream doesn't say which of a substitution's two players came on, and the order differs by
 * league and season: Premier League data lists the player going off first, Bundesliga data the
 * player coming on. Whoever is on the pitch is the one going off, so the pitch is tracked from the
 * starting XI through each substitution. That also reads a substitute who is later taken off right.
 * If the pitch doesn't settle it, a player still on the bench is the one coming on. Without a
 * lineup, the Premier League order is assumed.
 */
function substitution(event: ThirdPartyEvent, squad: Squad | undefined): { off: string | null; on: string | null } {
	const first: Person = event.player;
	const second: Person = event.assist;
	const onPitch = (person: Person) => squad?.pitch.some((other) => samePerson(other, person)) === true;
	const onBench = (person: Person) => squad?.bench.some((other) => samePerson(other, person)) === true;
	const cameOnFirst = onPitch(first) !== onPitch(second) ? onPitch(second) : onBench(first) && !onBench(second);
	const [off, on] = cameOnFirst ? [second, first] : [first, second];

	if (squad !== undefined) {
		takeFrom(squad.pitch, off);
		// The lineup's entry has the id the event may have left out.
		squad.pitch.push(takeFrom(squad.bench, on) ?? on);
	}
	return { off: decodeName(off.name), on: decodeName(on.name) };
}

export function parseEvents(events: ThirdPartyEvent[], lineups: ThirdPartyLineup[], sides: Sides): MatchEvent[] {
	// A shootout is shown by the score, not as goals in the 120th minute.
	const ordered = events
		.filter((event) => !event.comments?.toLowerCase().includes("shootout"))
		.sort((a, b) => a.time.elapsed - b.time.elapsed || (a.time.extra ?? 0) - (b.time.extra ?? 0));
	const squads = startingSquads(lineups);
	const bookings = secondBookings(ordered);
	const parsed: MatchEvent[] = [];

	for (const event of ordered) {
		const side = sideOf(event.team.id, sides);
		const kind = bookings.reds.has(event) ? "secondYellow" : eventKind(event);
		if (side === null || kind === null || bookings.yellows.has(event)) {
			continue;
		}

		let player = decodeName(event.player.name);
		let other = decodeName(event.assist.name);
		if (kind === "substitution") {
			({ off: player, on: other } = substitution(event, squads.get(event.team.id)));
		}

		parsed.push({
			minute: event.time.elapsed,
			extra: event.time.extra ?? null,
			side,
			kind,
			player,
			other,
			detail: event.detail ?? "",
		});
	}

	return parsed;
}

function numeric(value: number | string | null | undefined): number {
	if (value === null || value === undefined) {
		return 0;
	}
	const parsed = typeof value === "number" ? value : parseFloat(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

function shown(value: number | string | null | undefined): string {
	if (value === null || value === undefined) {
		return "0";
	}
	return String(value);
}

export function parseStats(statistics: MatchWithDetails["statistics"], sides: Sides): MatchStat[] {
	const home = statistics?.find(({ team }) => team.id === sides.home)?.statistics ?? [];
	const away = statistics?.find(({ team }) => team.id === sides.away)?.statistics ?? [];
	const stats: MatchStat[] = [];

	for (const { type, label } of shownStats) {
		const homeStat = home.find((stat) => stat.type === type);
		const awayStat = away.find((stat) => stat.type === type);
		if (!homeStat && !awayStat) {
			continue;
		}
		if ((homeStat?.value ?? null) === null && (awayStat?.value ?? null) === null) {
			continue;
		}

		const homeValue = numeric(homeStat?.value);
		const awayValue = numeric(awayStat?.value);
		const total = homeValue + awayValue;
		stats.push({
			label,
			home: shown(homeStat?.value),
			away: shown(awayStat?.value),
			homeShare: total > 0 ? homeValue / total : 0.5,
		});
	}

	return stats;
}

type PlayerExtras = Map<number, { rating: number | null; captain: boolean }>;

function playerExtras(players: ThirdPartyTeamPlayers | undefined): PlayerExtras {
	const extras: PlayerExtras = new Map();
	for (const { player, statistics } of players?.players ?? []) {
		const games = statistics[0]?.games;
		const rating = games?.rating ? parseFloat(games.rating) : null;
		extras.set(player.id, {
			rating: rating !== null && Number.isFinite(rating) ? rating : null,
			captain: games?.captain === true,
		});
	}
	return extras;
}

function lineupPlayer({ player }: ThirdPartyLineupPlayer, extras: PlayerExtras): LineupPlayer {
	const extra = player.id === null ? undefined : extras.get(player.id);
	return {
		number: player.number ?? null,
		name: decodeEntities(player.name),
		position: player.pos ?? null,
		rating: extra?.rating ?? null,
		captain: extra?.captain ?? false,
	};
}

export function parseLineup(
	lineup: ThirdPartyLineup | undefined,
	players: ThirdPartyTeamPlayers | undefined,
): Lineup | null {
	if (!lineup || lineup.startXI.length === 0) {
		return null;
	}
	const extras = playerExtras(players);
	return {
		formation: lineup.formation ?? null,
		coach: decodeName(lineup.coach?.name ?? null),
		startXI: lineup.startXI.map((player) => lineupPlayer(player, extras)),
		substitutes: lineup.substitutes.map((player) => lineupPlayer(player, extras)),
	};
}

export function parseLineups(match: MatchWithDetails, sides: Sides): { home: Lineup | null; away: Lineup | null } {
	const lineups = match.lineups ?? [];
	const players = match.players ?? [];
	const forTeam = (id: number) =>
		parseLineup(
			lineups.find(({ team }) => team.id === id),
			players.find(({ team }) => team.id === id),
		);
	return { home: forTeam(sides.home), away: forTeam(sides.away) };
}

/**
 * Upstream can list the same player more than once for a match, so each player is kept once. If
 * the rows disagree, "out" wins over "doubtful", as the firmer of the two.
 */
export function parseInjuries(rows: ThirdPartyInjury[], sides: Sides): Injury[] {
	const injuries = new Map<string, Injury>();
	for (const { player, team } of rows) {
		const side = sideOf(team.id, sides);
		const key = playerKey(player.id, player.name);
		if (side === null || key === null) {
			continue;
		}
		const injury: Injury = {
			side,
			player: decodeEntities(player.name),
			status: player.type.toLowerCase() === "questionable" ? "doubtful" : "out",
			reason: player.reason ?? null,
		};
		const seen = injuries.get(`${team.id}:${key}`);
		if (!seen || (seen.status === "doubtful" && injury.status === "out")) {
			injuries.set(`${team.id}:${key}`, injury);
		}
	}
	return [...injuries.values()];
}

export function sidesOf(match: MatchWithDetails): Sides {
	return { home: match.teams.home.id, away: match.teams.away.id };
}
