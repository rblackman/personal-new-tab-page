import type Paging from "./paging";
import type Parameters from "./parameters";

type ThirdPartyResponse<T> = {
	errors: unknown[];
	get: string;
	paging: Paging;
	parameters: Parameters;
	response: T[];
	results: number;
};
export default ThirdPartyResponse;
