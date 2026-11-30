import Periods from "./periods"
import Status from "./status"
import Venue from "./venue"

type Fixture = {
	date: string
	id: number
	periods: Periods
	referee: string | null;
	status: Status
	timestamp: number
	timezone: string
	venue: Venue
}

export default Fixture;
