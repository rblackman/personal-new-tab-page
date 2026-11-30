import type Fixture from "./fixture";
import type Goals from "./goals";
import type League from "./league";
import type Score from "./score";
import type Teams from "./teams";

type Match = {
	fixture: Fixture;
	goals: Goals;
	league: League;
	score: Score;
	teams: Teams;
};
export default Match;
