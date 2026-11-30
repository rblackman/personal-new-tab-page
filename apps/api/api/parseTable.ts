import throwError from "@helpers/throwError";
import type StandingModifier from "@spurs-new-tab/api-types/standingModifier";
import type Table from "@spurs-new-tab/api-types/table";
import type { Standing, TableStats, TeamInfo } from "@spurs-new-tab/api-types/table";
import type LeagueTableLeague from "@t/thirdParty/leagueTableLeague";
import type TablePosition from "@t/thirdParty/tablePosition";
import type ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import "server-only";
import abbreviateTeamName from "./abbreviateTeamName";
import shortenTeamName from "./shortenTeamName";

const teamId = parseInt(
	process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError("Missing THIRD_PARTY_API_KEY_TEAM_ID"),
	10,
);
const abbreviatedItemsCount = parseInt(
	process.env.ABBREVIATED_ITEMS_COUNT ?? throwError("Missing ABBREVIATED_ITEMS_COUNT"),
	10,
);

function getCurrentPositionIndex(standings: Standing[]): number {
	const currentPosition = standings.findIndex((standing) => standing.team.id === teamId);
	console.log("currentPositionIndex", currentPosition);
	if (currentPosition === -1) {
		throwError(`Cannot find team ${teamId} in standings`);
	}
	return currentPosition;
}

function getAbbreviatedStartIndex(standings: Standing[], currentPosition: number): number {
	const totalTeams = standings.length;

	if (currentPosition < 2) {
		return 0;
	}

	const minPosition = totalTeams - abbreviatedItemsCount;
	const startPosition = Math.min(minPosition, currentPosition - 1);
	return startPosition;
}

function parseStandingModifier(description: string | null | undefined): StandingModifier {
	if (description === null || description === undefined || description.length === 0) {
		return null;
	}

	if (description.indexOf("Promotion - Champions League") !== -1) {
		return "Champion's League";
	}

	if (description.indexOf("Promotion - Europa League") !== -1) {
		return "Europa League";
	}

	if (description.indexOf("Promotion - Europa Conference League") !== -1) {
		return "Europa Conference League";
	}

	if (description.indexOf("Relegation") !== -1) {
		return "Relegation";
	}

	return null;
}

function parseStanding(tablePosition: TablePosition): Standing {
	const {
		team: { id, logo, name },
	} = tablePosition;
	const team: TeamInfo = {
		id,
		logo,
		name,
		shortName: shortenTeamName(name),
		abbreviation: abbreviateTeamName(name),
	};

	const {
		all: {
			goals: { for: goalsFor, against: goalsAgainst },
			lose: loss,
			win,
			played: gamesPlayed,
		},
		points,
		rank: currentPosition,
		description,
		form,
	} = tablePosition;
	const stats: TableStats = {
		goalsFor,
		goalsAgainst,
		goalDifference: goalsFor - goalsAgainst,
		points,
		standingModifier: parseStandingModifier(description),
		currentPosition,
		form,
		win,
		draw: gamesPlayed - win - loss,
		loss,
		gamesPlayed,
	};

	return {
		team,
		stats,
	};
}

export default function parseTable({ response: leagues }: ThirdPartyResponse<LeagueTableLeague>): Table {
	if (leagues.length === 0) {
		throwError("No leagues found");
	}
	if (leagues.length !== 1) {
		console.warn(`Expected 1 league, got ${leagues.length}`);
	}

	const {
		league: { standings },
	} = leagues[0];

	if (standings.length === 0) {
		throwError("No standings found");
	} else if (standings.length !== 1) {
		console.warn(`Expected 1 standings, got ${standings.length}`);
	}

	const fullTable = standings[0]
		.map(parseStanding)
		.sort(({ stats: { currentPosition: a } }, { stats: { currentPosition: b } }) => a - b);

	const currentPositionIndex = getCurrentPositionIndex(fullTable);
	const abbreviatedTableStartIndex = getAbbreviatedStartIndex(fullTable, currentPositionIndex);
	const abbreviatedTable = fullTable.slice(
		abbreviatedTableStartIndex,
		abbreviatedTableStartIndex + abbreviatedItemsCount,
	);
	const { stats } = fullTable[currentPositionIndex];

	return {
		fullTable,
		abbreviatedTable,
		stats,
	};
}
