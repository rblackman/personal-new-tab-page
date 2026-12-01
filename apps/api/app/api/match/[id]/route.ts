import validateApiKey from "@helpers/validateApiKey";
import { getMatchDetails } from "@lib/details";
import type ApiError from "@spurs-new-tab/api-types/apiError";
import "server-only";

function error(code: number, message: string, headers: HeadersInit = {}): Response {
	const body: ApiError = { code, message };
	return Response.json(body, { status: code, headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
	if (!validateApiKey(request)) {
		return error(401, "Unauthorized");
	}

	const { id: rawId } = await params;
	// Digits only, so "12abc" or "1e3" isn't read as a number.
	if (!/^\d{1,10}$/.test(rawId)) {
		return error(400, "The match id must be a number");
	}
	const id = parseInt(rawId, 10);

	try {
		const details = await getMatchDetails(id);
		if (!details) {
			return error(404, "No match with that id");
		}
		return Response.json(details);
	} catch (exception) {
		console.error("Couldn't build the match details response", { id, exception });
		return error(503, "Match details are unavailable right now", { "Retry-After": "900" });
	}
}
