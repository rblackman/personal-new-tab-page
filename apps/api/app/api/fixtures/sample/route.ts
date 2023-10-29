import getRequestType from '@helpers/getRequestType';
import validateApiKey from '@helpers/validateApiKey';
import previous from '@sample/previous.json';
import upcoming from '@sample/upcoming.json';
import 'server-only';

export async function GET(request: Request) {

	if (!validateApiKey(request)) {
		return Response.json({}, { status: 401, statusText: 'Unauthorized' });
	}

	return Response.json(getRequestType(request) === 'next' ? upcoming : previous);
}
