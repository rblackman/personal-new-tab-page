import StandingModifier from "@t/response/standingModifier";

export default function parseStandingModifier(description: string | null | undefined): StandingModifier {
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
