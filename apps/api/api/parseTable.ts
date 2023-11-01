import throwError from "@helpers/throwError";
import StandingModifier from "@t/response/standingModifier";
import Table, { Standing, TableStats, TeamInfo } from "@t/response/table";
import LeagueTableLeague from "@t/thirdParty/leagueTableLeague";
import TablePosition from "@t/thirdParty/tablePosition";
import ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import 'server-only';

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));
const abbreviatedItemsCount = parseInt(process.env.ABBREVIATED_ITEMS_COUNT ?? throwError('Missing ABBREVIATED_ITEMS_COUNT'));

function getCurrentPositionIndex(standings: Standing[]): number {
	const currentPosition = standings.findIndex(standing => standing.team.id === teamId);
	console.log('currentPositionIndex', currentPosition);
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

function shortenTeamName(name: string) {
	switch (name) {
		case "Manchester City":
			return "City";
		case "Manchester United":
			return "United";
		case "Tottenham":
			return "Spurs";
		case "Leeds":
			return "Leeds";
		case "Aston Villa":
			return "Villa";
		case "Crystal Palace":
			return "Palace";
		case "Sheffield Utd":
			return "Sheffield";
		case "Queens Park Rangers":
			return "QPR";
		case "Nottingham Forest":
			return "Forest";
		default:
			return name;
	}
}

function abbreviateTeamName(name: string) {
	switch (name) {
		case "Manchester City":
			return "MCI";
		case "Manchester United":
			return "MUN";
		case "Liverpool":
			return "LIV";
		case "Chelsea":
			return "CHE";
		case "Leicester":
			return "LEI";
		case "West Ham":
			return "WHU";
		case "Tottenham":
			return "TOT";
		case "Arsenal":
			return "ARS";
		case "Leeds":
			return "LEE";
		case "Everton":
			return "EVE";
		case "Aston Villa":
			return "AVL";
		case "Newcastle":
			return "NEW";
		case "Wolves":
			return "WOL";
		case "Crystal Palace":
			return "CRY";
		case "Southampton":
			return "SOU";
		case "Brighton":
			return "BHA";
		case "Burnley":
			return "BUR";
		case "Fulham":
			return "FUL";
		case "West Brom":
			return "WBA";
		case "Sheffield Utd":
			return "SHU";
		case "Brentford":
			return "BRE";
		case "Nottingham Forest":
			return "NOT";
		case "Bournemouth":
			return "BOU";
		case "Luton":
			return "LUT";
		case "Cardiff":
			return "CAR";
		case "Stoke":
			return "STO";
		case "Queens Park Rangers":
			return "QPR";
		case "Reading":
			return "REA";
		case "Middlesbrough":
			return "MID";
		case "Bristol City":
			return "BRI";
		case "Swansea":
			return "SWA";
		case "Preston":
			return "PRE";
		case "Derby":
			return "DER";
		case "Huddersfield":
			return "HUD";
		case "Blackburn":
			return "BLA";
		case "Birmingham":
			return "BIR";
		case "Charlton":
			return "CHA";
		case "Hull":
			return "HUL";
		case "Wigan":
			return "WIG";
		case "Portsmouth":
			return "POR";
		case "Coventry":
			return "COV";
		case "Sunderland":
			return "SUN";
		case "Ipswich":
			return "IPS";
		case "Rotherham":
			return "ROT";
		case "Peterborough":
			return "PET";
		case "Oxford":
			return "OXF";
		case "Lincoln":
			return "LIN";
		case "Gillingham":
			return "GIL";
		case "Burton":
			return "BUR";
		case "Bristol Rovers":
			return "BRI";
		case "Rochdale":
			return "ROC";
		case "Northampton":
			return "NOR";
		case "AFC Wimbledon":
			return "AFC";
		case "Shrewsbury":
			return "SHE";
		case "Swindon":
			return "SWI";
		case "Crewe":
			return "CRE";
		case "Plymouth":
			return "PLY";
		case "Wigan Athletic":
			return "WIG";
		case "Doncaster":
			return "DON";
		case "Milton Keynes Dons":
			return "MIL";
		case "Blackpool":
			return "BLA";
		default:
			console.warn(`No abbreviation for ${name}`);
			return name;
	}
}


function parseStanding(tablePosition: TablePosition): Standing {
	const { team: { id, logo, name } } = tablePosition;
	const team: TeamInfo = {
		id,
		logo,
		name,
		shortName: shortenTeamName(name),
		abbreviation: abbreviateTeamName(name)
	};

	const { all: { goals: { for: goalsFor, against: goalsAgainst }, lose: loss, win, played: gamesPlayed }, points, rank: currentPosition, description, form } = tablePosition;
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
		gamesPlayed
	};

	return {
		team,
		stats
	};
}

export default function parseTable({ response: leagues }: ThirdPartyResponse<LeagueTableLeague>): Table {
	if (leagues.length === 0) {
		throwError('No leagues found');
	}
	if (leagues.length !== 1) {
		console.warn(`Expected 1 league, got ${leagues.length}`);
	}

	const { league: { standings } } = leagues[0];

	if (standings.length === 0) {
		throwError('No standings found');
	} else if (standings.length !== 1) {
		console.warn(`Expected 1 standings, got ${standings.length}`);
	}

	const fullTable = standings[0]
		.map(parseStanding)
		.sort(({ stats: { currentPosition: a } }, { stats: { currentPosition: b } }) => a - b);

	const currentPositionIndex = getCurrentPositionIndex(fullTable);
	const abbreviatedTableStartIndex = getAbbreviatedStartIndex(fullTable, currentPositionIndex);
	const abbreviatedTable = fullTable.slice(abbreviatedTableStartIndex, abbreviatedTableStartIndex + abbreviatedItemsCount);
	const { stats } = fullTable[currentPositionIndex];

	return {
		fullTable,
		abbreviatedTable,
		stats
	}
}
