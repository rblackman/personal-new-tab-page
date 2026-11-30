export default function abbreviateTeamName(name: string) {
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
