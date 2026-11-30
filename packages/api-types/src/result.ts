import type Fixture from "./fixture";
import type Score from "./score";

export function isResult(item: Fixture | Result): item is Result {
	return (item as Result).score !== undefined;
}

type Result = Fixture & {
	score: Score;
};

export default Result;
