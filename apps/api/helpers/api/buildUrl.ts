import throwError from "../throwError";
import { getRequestQueryStringParamByType } from "./getRequestType";

const teamId = parseInt(process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError('Missing THIRD_PARTY_API_KEY_TEAM_ID'));
const endpoint = process.env.THIRD_PARTY_API_ENDPOINT ?? throwError('Missing THIRD_PARTY_API_ENDPOINT');

export default function buildUrl(type: 'next' | 'last'): string {
	const url = `${endpoint}/fixtures?team=${teamId}&${getRequestQueryStringParamByType(type)}`;
	console.log('built url', { url });
	return url;
}
