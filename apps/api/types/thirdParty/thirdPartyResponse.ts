import Match from "./match";
import Paging from "./paging";
import Parameters from "./parameters";

type ThirdPartyResponse = {
	errors: unknown[]
	get: 'fixtures';
	paging: Paging;
	parameters: Parameters;
	response: Match[];
	results: number;
}
export default ThirdPartyResponse;
