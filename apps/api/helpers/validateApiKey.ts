import "server-only";
import { apiKeyMatches, parseApiKeys } from "@lib/apiKeys";
import throwError from "./throwError";

// One key, or several separated by commas while a rotation is under way. See the README.
const acceptedKeys = parseApiKeys(process.env.API_KEY ?? throwError("Missing API_KEY"));
if (acceptedKeys.length === 0) {
	throwError("API_KEY has no keys");
}

export default function validateApiKey(request: Request): boolean {
	if (process.env.NODE_ENV === "development") {
		console.info("Skipping API key validation in development mode");
		return true;
	}

	return apiKeyMatches(request.headers.get("X-ApiKey"), acceptedKeys);
}
