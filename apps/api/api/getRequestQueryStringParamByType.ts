import throwError from "@helpers/throwError";
import 'server-only';

const nextCount = parseInt(process.env.NEXT_COUNT ?? throwError('Missing NEXT_COUNT'));
const previousCount = parseInt(process.env.PREVIOUS_COUNT ?? throwError('Missing PREVIOUS_COUNT'));

export default function getRequestQueryStringParamByType(type: 'next' | 'last'): string {
	if (type === 'next') {
		return `next=${nextCount}`;
	}
	return `last=${previousCount}`;
}
