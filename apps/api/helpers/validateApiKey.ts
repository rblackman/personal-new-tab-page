import 'server-only';
import throwError from "./throwError";

const correctApiKey = process.env.API_KEY ?? throwError('Missing API_KEY');

export default function validateApiKey(request: Request): boolean {
	if (process.env.NODE_ENV === 'development') {
		console.info('Skipping API key validation in development mode');
		return true;
	}

	const apiKey = request.headers.get('X-ApiKey');
	return apiKey === correctApiKey;
}
