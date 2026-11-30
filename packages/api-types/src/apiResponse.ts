import type Form from "./form";
import type Result from "./result";
import type Table from "./table";
import type Upcoming from "./upcoming";

type ApiResponse = {
	/** When the oldest part of this data was fetched from upstream (ISO 8601). */
	timestamp: string;
	/** When newer data may be available; clients should not poll before this (ISO 8601). */
	refreshAfter: string;
	form: Form[];
	previousMatches: Result[];
	upcomingMatches: Upcoming[];
	table: Table;
};
export default ApiResponse;
