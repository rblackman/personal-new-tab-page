import api from "@api";
import throwError from "@helpers/throwError";
import validateApiKey from "@helpers/validateApiKey";
import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import NodeCache from "node-cache";
import "server-only";

const key = "cached-api-response";
const cache = new NodeCache({
	stdTTL: parseInt(process.env.REVALIDATE ?? throwError("REVALIDATE not set"), 10),
	useClones: false,
	deleteOnExpire: true,
});

function getDataFromCache(): ApiResponse | null {
	const value = cache.get<ApiResponse>(key);
	if (value) {
		console.debug("cache hit");
		return value;
	}

	console.debug("cache miss");
	return null;
}

function cacheData(apiResponse: ApiResponse): void {
	console.debug("Caching data");
	cache.set(key, apiResponse);
}

export async function GET(request: Request) {
	// ensure that an the request is authenticated
	if (!validateApiKey(request)) {
		return Response.json({}, { status: 401, statusText: "Unauthorized" });
	}

	let data: ApiResponse | null = getDataFromCache();

	if (data !== null) {
		return Response.json(data);
	}

	try {
		data = await api.getData();
	} catch {
		return Response.json({}, { status: 500, statusText: "Internal Server Error" });
	}

	cacheData(data);
	return Response.json(data);
}
