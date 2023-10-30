import Form from "./form";
import Result from "./result";
import Upcoming from "./upcoming";

type ApiResponse = {
	form: Form[];
	previousMatches: Result[];
	upcomingMatches: Upcoming[];
};
export default ApiResponse;
