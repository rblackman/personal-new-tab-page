export default function shortenTeamName(name: string) {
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
		case "Hull City":
			return "Hull";
		default:
			return name;
	}
}
