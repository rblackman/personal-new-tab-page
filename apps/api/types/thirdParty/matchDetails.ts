// The parts of API-Football's `fixtures?id=` response that the list endpoint leaves out. Fields
// we don't read are left off. Values that upstream sometimes sends as null are typed that way.
import type Match from "./match";

type TeamRef = {
	id: number;
	name: string;
	logo: string;
};

type PersonRef = {
	id: number | null;
	name: string | null;
};

export type ThirdPartyEvent = {
	time: { elapsed: number; extra: number | null };
	team: TeamRef;
	player: PersonRef;
	assist: PersonRef;
	/** "Goal", "Card", "subst" or "Var". */
	type: string;
	/**
	 * For example "Normal Goal", "Own Goal", "Penalty", "Missed Penalty", "Yellow Card". Null on the
	 * odd VAR check with no outcome recorded.
	 */
	detail: string | null;
	comments: string | null;
};

export type ThirdPartyLineupPlayer = {
	player: {
		id: number | null;
		name: string;
		number: number | null;
		pos: string | null;
		grid: string | null;
	};
};

export type ThirdPartyLineup = {
	team: TeamRef;
	coach: { id: number | null; name: string | null } | null;
	formation: string | null;
	startXI: ThirdPartyLineupPlayer[];
	substitutes: ThirdPartyLineupPlayer[];
};

export type ThirdPartyStatistic = {
	type: string;
	value: number | string | null;
};

export type ThirdPartyTeamStatistics = {
	team: TeamRef;
	statistics: ThirdPartyStatistic[];
};

export type ThirdPartyPlayerStats = {
	player: { id: number; name: string };
	statistics: {
		games: { rating: string | null; captain: boolean | null };
	}[];
};

export type ThirdPartyTeamPlayers = {
	team: TeamRef;
	players: ThirdPartyPlayerStats[];
};

/** One match from `fixtures?id=`, with everything that happened in it. */
export type MatchWithDetails = Match & {
	events?: ThirdPartyEvent[];
	lineups?: ThirdPartyLineup[];
	statistics?: ThirdPartyTeamStatistics[];
	players?: ThirdPartyTeamPlayers[];
};

/** One row of `injuries?fixture=`. */
export type ThirdPartyInjury = {
	player: {
		id: number | null;
		name: string;
		/** "Missing Fixture" or "Questionable". */
		type: string;
		reason: string | null;
	};
	team: TeamRef;
};
