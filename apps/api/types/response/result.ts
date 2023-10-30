import Form from "./form";
import Status from "./status";

type Result = {
	opponent: string;
	venue: string;
	wasHome: boolean;
	score: number;
	opponentScore: number;
	result: Form;
	date: string;
	competition: string;
	status: Status;
	logo: string;
	opponentLogo: string;
	competitionLogo: string;
}

export default Result;
