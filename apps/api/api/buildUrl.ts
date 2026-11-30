import throwError from "@helpers/throwError";
import dayjs from "dayjs";
import "server-only";

const teamId = parseInt(
	process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError("Missing THIRD_PARTY_API_KEY_TEAM_ID"),
	10,
);
const leagueId = parseInt(process.env.THIRD_PARTY_API_LEAGUE_ID ?? throwError("Missing THIRD_PARTY_API_LEAGUE_ID"), 10);
const endpoint = process.env.THIRD_PARTY_API_ENDPOINT ?? throwError("Missing THIRD_PARTY_API_ENDPOINT");
const nextCount = parseInt(process.env.NEXT_COUNT ?? throwError("Missing NEXT_COUNT"), 10);
const previousCount = parseInt(process.env.PREVIOUS_COUNT ?? throwError("Missing PREVIOUS_COUNT"), 10);

export default function getSeason(date: Date | null = null): number {
	const dayJsDate = dayjs(date ?? new Date());
	const year = dayJsDate.year();
	const month = dayJsDate.month();

	if (month <= 5) {
		return year - 1;
	}
	return year;
}

function getRequestQueryStringParamByType(type: "next" | "last"): string {
	if (type === "next") {
		return `next=${nextCount}`;
	}
	return `last=${previousCount}`;
}

export function buildFixturesUrl(type: "next" | "last"): string {
	const url = `${endpoint}/fixtures?team=${teamId}&${getRequestQueryStringParamByType(type)}`;
	console.debug("built fixture url", { url });
	return url;
}

export function buildTableUrl(): string {
	const season = getSeason();
	const url = `${endpoint}/standings?season=${season}&league=${leagueId}`;
	console.debug("built table url", { url });
	return url;
}
