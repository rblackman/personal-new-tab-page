import Status from "./status";

type Upcoming = {
	date: string;
	isHome: boolean;
	venue: string;
	opponent: string;
	competition: string;
	status: Status;
	logo: string;
	opponentLogo: string;
	competitionLogo: string;
};

export default Upcoming;
