/**
 * Three letter codes for the table and fixture cards, keyed by the team name API-Football sends.
 * API-Football sometimes renames a team (Hull became Hull City), so a name missing here falls back
 * to a code made from the name and logs a warning, rather than showing the full name.
 */
const abbreviations: Readonly<Record<string, string>> = {
	"Manchester City": "MCI",
	"Manchester United": "MUN",
	Liverpool: "LIV",
	Chelsea: "CHE",
	Leicester: "LEI",
	"West Ham": "WHU",
	Tottenham: "TOT",
	Arsenal: "ARS",
	Leeds: "LEE",
	Everton: "EVE",
	"Aston Villa": "AVL",
	Newcastle: "NEW",
	Wolves: "WOL",
	"Crystal Palace": "CRY",
	Southampton: "SOU",
	Brighton: "BHA",
	Burnley: "BUR",
	Fulham: "FUL",
	"West Brom": "WBA",
	"Sheffield Utd": "SHU",
	Brentford: "BRE",
	"Nottingham Forest": "NOT",
	Bournemouth: "BOU",
	Luton: "LUT",
	Cardiff: "CAR",
	Stoke: "STO",
	"Queens Park Rangers": "QPR",
	Reading: "REA",
	Middlesbrough: "MID",
	"Bristol City": "BRC",
	Swansea: "SWA",
	Preston: "PRE",
	Derby: "DER",
	Huddersfield: "HUD",
	Blackburn: "BLA",
	Birmingham: "BIR",
	Charlton: "CHA",
	Hull: "HUL",
	Wigan: "WIG",
	Portsmouth: "POR",
	Coventry: "COV",
	Sunderland: "SUN",
	Ipswich: "IPS",
	Rotherham: "ROT",
	Peterborough: "PET",
	Oxford: "OXF",
	Lincoln: "LIN",
	Gillingham: "GIL",
	Burton: "BRT",
	"Bristol Rovers": "BRR",
	Rochdale: "ROC",
	Northampton: "NOR",
	"AFC Wimbledon": "AFC",
	Shrewsbury: "SHR",
	Swindon: "SWI",
	Crewe: "CRE",
	Plymouth: "PLY",
	"Wigan Athletic": "WIG",
	Doncaster: "DON",
	"Milton Keynes Dons": "MIL",
	Blackpool: "BPL",
	"Hull City": "HUL",
};

/** Makes a three letter code from a name, skipping words like "FC" and "AFC". */
export function fallbackAbbreviation(name: string): string {
	const words = name
		.split(/[^A-Za-z]+/)
		.filter((word) => word.length > 0 && !["FC", "AFC", "CF", "SC"].includes(word.toUpperCase()));
	const first = words[0];
	if (first === undefined) {
		return name.slice(0, 3).toUpperCase();
	}
	return first.slice(0, 3).toUpperCase();
}

export default function abbreviateTeamName(name: string): string {
	if (Object.hasOwn(abbreviations, name)) {
		return abbreviations[name] as string;
	}
	const fallback = fallbackAbbreviation(name);
	console.warn(`No abbreviation for ${name}, using ${fallback}`);
	return fallback;
}
