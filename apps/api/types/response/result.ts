import type Fixture from "./fixture";
import type Score from "./score";

type Result = Fixture & {
	score: Score;
};

export default Result;
