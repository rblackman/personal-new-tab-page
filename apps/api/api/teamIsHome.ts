import throwError from "@helpers/throwError";
import type Match from "@t/thirdParty/match";
import "server-only";

const teamId = parseInt(
	process.env.THIRD_PARTY_API_KEY_TEAM_ID ?? throwError("Missing THIRD_PARTY_API_KEY_TEAM_ID"),
	10,
);

export default function teamIsHome(match: Match): boolean {
	const {
		teams: {
			home: { id },
		},
	} = match;
	return id === teamId;
}
