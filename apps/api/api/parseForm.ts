import throwError from "@helpers/throwError";
import type Form from "@spurs-new-tab/api-types/form";
import type Match from "@t/thirdParty/match";
import type ThirdPartyResponse from "@t/thirdParty/thirdPartyResponse";
import dayjs from "dayjs";
import teamIsHome from "./teamIsHome";

function parseFormFixture(match: Match): Form {
	const {
		goals: { home, away },
	} = match;

	if (home === null || away === null) {
		throwError("Missing goals");
	}

	if (home === away) {
		return "D";
	}

	const homeTeam = teamIsHome(match);

	if (homeTeam) {
		return home > away ? "W" : "L";
	} else {
		return away > home ? "W" : "L";
	}
}

export function parseForm(data: ThirdPartyResponse<Match>): Form[] {
	const { response } = data;

	return response
		.map((match) => ({
			date: dayjs(match.fixture.date),
			form: parseFormFixture(match),
		}))
		.sort((a, b) => (a.date.isBefore(b.date) ? 1 : -1))
		.map(({ form }) => form);
}
