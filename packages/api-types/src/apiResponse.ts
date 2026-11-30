import type Form from "./form";
import type Result from "./result";
import type Table from "./table";
import type Upcoming from "./upcoming";

type ApiResponse = {
	timestamp: string;
	form: Form[];
	previousMatches: Result[];
	upcomingMatches: Upcoming[];
	table: Table;
};
export default ApiResponse;
