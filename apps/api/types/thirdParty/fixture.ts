import type Periods from "./periods";
import type Status from "./status";
import type Venue from "./venue";

type Fixture = {
	date: string;
	id: number;
	periods: Periods;
	referee: string | null;
	status: Status;
	timestamp: number;
	timezone: string;
	venue: Venue;
};

export default Fixture;
