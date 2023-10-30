import Fixture from "./fixture"
import Goals from "./goals"
import League from "./league"
import Score from "./score"
import Teams from "./teams"

type Match = {
	fixture: Fixture
	goals: Goals
	league: League
	score: Score
	teams: Teams
}
export default Match;
