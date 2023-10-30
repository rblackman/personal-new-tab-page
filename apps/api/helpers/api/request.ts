import throwError from '@helpers/throwError';
import previous from '@sample/previous.json';
import upcoming from '@sample/upcoming.json';
import RequestError from '@t/thirdParty/requestError';
import ThirdPartyResponse from '@t/thirdParty/thirdPartyResponse';
import 'server-only';
import buildUrl from './buildUrl';

const apiKey = process.env.THIRD_PARTY_API_KEY ?? throwError('Missing THIRD_PARTY_API_KEY');
const host = process.env.THIRD_PARTY_API_HOST ?? throwError('Missing THIRD_PARTY_API_HOST');
const revalidate = parseInt(process.env.REVALIDATE ?? '3600');
const useSample = process.env.USE_SAMPLE_DATA === 'true';

function isRequestError<T>(value: T | RequestError): value is RequestError {
	return (value as RequestError).code !== undefined && (value as RequestError).message !== undefined;
}

async function makeRequest<T>(url: string): Promise<T | RequestError> {
	const options = {
		method: 'GET',
		headers: {
			'X-RapidAPI-Key': apiKey,
			'X-RapidAPI-Host': host,
			'Accept': 'application/json'
		},
		next: {
			revalidate
		}
	};

	// make http request
	let response: Response | null = null;
	try {
		response = await fetch(url, options);
	} catch (exception) {
		console.error("Error fetching data", { exception });
		return {
			code: 500,
			message: `Error fetching data at: ${url}`
		};
	}

	// validate http response
	if (!response.ok) {
		console.error("Error fetching data", { response });
		return {
			code: response.status,
			message: `Error fetching data at: ${url}\nMessage: ${response.statusText}`
		};
	}

	// parse response and deserialize json
	let json: T | null | undefined = null;
	try {
		json = await response.json() as T;
	}
	catch (exception) {
		console.log('Failed to deserialize JSON', { exception });
		return {
			code: 500,
			message: `Exception when deserializing JSON at: ${url}`
		};
	}

	if (json === null || json === undefined) {
		return {
			code: 500,
			message: `Failed to deserialize JSON at: ${url}`
		};
	}

	return json;
}

export async function getUpcomingFixtures() {
	if (useSample) {
		return upcoming as ThirdPartyResponse;
	}

	const url = buildUrl('next');
	const result = await makeRequest<ThirdPartyResponse>(url);

	if (isRequestError(result)) {
		throwError(result.message);
	}

	return result;
}

export async function getRecentFixtures() {
	if (useSample) {
		return previous as ThirdPartyResponse;
	}

	const url = buildUrl('last');
	const result = await makeRequest<ThirdPartyResponse>(url);

	if (isRequestError(result)) {
		throwError(result.message);
	}

	return result;
}
