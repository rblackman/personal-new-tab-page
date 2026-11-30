import api from "@api";
import validateApiKey from "@helpers/validateApiKey";
import type ApiError from "@spurs-new-tab/api-types/apiError";
import "server-only";

export async function GET(request: Request) {
	if (!validateApiKey(request)) {
		const error: ApiError = { code: 401, message: "Unauthorized" };
		return Response.json(error, { status: 401 });
	}

	try {
		// Upstream caching lives in lib/cache.ts, so every request here is cheap.
		return Response.json(await api.getData());
	} catch (exception) {
		console.error("Couldn't build the fixtures response", { exception });
		const error: ApiError = { code: 503, message: "Match data is unavailable right now" };
		return Response.json(error, { status: 503, headers: { "Retry-After": "900" } });
	}
}
