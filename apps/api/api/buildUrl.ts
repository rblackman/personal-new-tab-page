import throwError from "@helpers/throwError";
import 'server-only';
import getRequestQueryStringParamByType from "./getRequestQueryStringParamByType";
import getSeason from "./getSeason";

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));
const leagueId = parseInt(process.env.THIRD_PARTY_API_LEAGUE_ID ?? throwError('Missing THIRD_PARTY_API_LEAGUE_ID'));
const endpoint = process.env.THIRD_PARTY_API_ENDPOINT ?? throwError('Missing THIRD_PARTY_API_ENDPOINT');

export function buildFixturesUrl(type: 'next' | 'last'): string {
	const url = `${endpoint}/fixtures?team=${teamId}&${getRequestQueryStringParamByType(type)}`;
	console.debug('built fixture url', { url });
	return url;
}

export function buildTableUrl(): string {
	const season = getSeason();
	const url = `${endpoint}/standings?season=${season}&league=${leagueId}`
	console.debug('built table url', { url });
	return url;
}

