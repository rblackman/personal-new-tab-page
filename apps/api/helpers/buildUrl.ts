import { getRequestQueryStringParam } from "./getRequestType";
import throwError from "./throwError";

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));
const endpoint = process.env.THIRD_PARTY_API_ENDPOINT ?? throwError('Missing THIRD_PARTY_API_ENDPOINT');

export default function buildUrl(request: Request): string {
	const url = `${endpoint}/fixtures?team=${teamId}&${getRequestQueryStringParam(request)}`;
	console.log('built url', { url });
	return url;
}
