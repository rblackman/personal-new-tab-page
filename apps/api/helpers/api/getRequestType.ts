import throwError from "../throwError";

const nextCount = parseInt(process.env.NEXT_COUNT ?? throwError('Missing NEXT_COUNT'));
const previousCount = parseInt(process.env.PREVIOUS_COUNT ?? throwError('Missing PREVIOUS_COUNT'));

export default function getRequestType(request: Request): 'next' | 'last' {
	const { searchParams } = new URL(request.url);
	const type = searchParams.get('type');
	if (type === null || type !== 'last') {
		return 'next';
	}
	return 'last';
}

export function getRequestQueryStringParamFromRequest(request: Request): string {
	const type = getRequestType(request);
	return getRequestQueryStringParamByType(type);
}

export function getRequestQueryStringParamByType(type: 'next' | 'last'): string {
	if (type === 'next') {
		return `next=${nextCount}`;
	}
	return `last=${previousCount}`;
}
