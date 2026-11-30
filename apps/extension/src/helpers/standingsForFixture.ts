import type Fixture from "@spurs-new-tab/api-types/fixture";
import type { Standing } from "@spurs-new-tab/api-types/table";
import highlightTeam from "../consts/highlightTeam";

/** The two teams in a fixture, higher in the table first, for the small table under it. */
export default function standingsForFixture(fullTable: Standing[], fixture: Fixture): Standing[] {
	const opponentId = fixture.home.id === highlightTeam ? fixture.away.id : fixture.home.id;
	const ours = fullTable.find(({ team }) => team.id === highlightTeam);
	const theirs = fullTable.find(({ team }) => team.id === opponentId);
	if (!ours || !theirs) {
		return [];
	}
	return ours.stats.currentPosition < theirs.stats.currentPosition ? [ours, theirs] : [theirs, ours];
}
