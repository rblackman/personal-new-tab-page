import type Paging from "./paging";
import type Parameters from "./parameters";

type ThirdPartyResponse<T> = {
	/** An empty array on success; an object of messages (e.g. plan limits) on failure. */
	errors: unknown[] | Record<string, string>;
	get: string;
	paging: Paging;
	parameters: Parameters;
	response: T[];
	results: number;
};
export default ThirdPartyResponse;
