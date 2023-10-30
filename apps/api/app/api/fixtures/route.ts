
import getData from '@helpers/api/getData';
import validateApiKey from '@helpers/api/validateApiKey';
import 'server-only';

export const revalidate = 3600;


export async function GET(request: Request) {

	// ensure that an the request is authenticated
	if (!validateApiKey(request)) {
		return Response.json({}, { status: 401, statusText: 'Unauthorized' });
	}

	try {
		const data = await getData();
		return Response.json(data);
	} catch (error) {
		return Response.json({}, { status: 500, statusText: 'Internal Server Error' });
	}

}
