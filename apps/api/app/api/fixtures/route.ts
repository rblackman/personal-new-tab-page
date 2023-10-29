
import buildUrl from '@helpers/buildUrl';
import throwError from '@helpers/throwError';
import validateApiKey from '@helpers/validateApiKey';
import 'server-only';

export const revalidate = 3600;

const thirdParty = {
	apiKey: process.env.THIRD_PARTY_API_KEY ?? throwError('Missing THIRD_PARTY_API_KEY'),
	host: process.env.THIRD_PARTY_API_HOST ?? throwError('Missing THIRD_PARTY_API_HOST'),
};

export async function GET(request: Request) {

	// ensure that an the request is authenticated
	if (!validateApiKey(request)) {
		return Response.json({}, { status: 401, statusText: 'Unauthorized' });
	}

	// setup http request
	const url = buildUrl(request);
	const options = {
		method: 'GET',
		headers: {
			'X-RapidAPI-Key': thirdParty.apiKey,
			'X-RapidAPI-Host': thirdParty.host,
			'Accept': 'application/json'
		},
		next: {
			revalidate: 3600
		}
	};

	// make http request
	let response: Response | null = null;
	try {
		response = await fetch(url, options);
	} catch (exception) {
		console.error("Error fetching data", { exception });
		return Response.json({}, { status: 500, statusText: 'Error fetching data' });
	}

	// validate http response
	if (!response.ok) {
		console.error("Error fetching data", { response });
		return Response.json({}, { status: response.status, statusText: response.statusText });
	}

	// parse response and deserialize json
	let json: unknown | null = null;
	try {
		json = await response.json();
	}
	catch (exception) {
		return Response.json({}, { status: 500, statusText: 'Could not deserialize data' });
	}

	// return response
	console.log('json', { json });
	return Response.json(json);
}
