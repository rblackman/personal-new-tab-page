import type { Standing } from "@spurs-new-tab/api-types/table";
import LeagueTable from "../leagueTable/leagueTable";

interface Props {
	standings: Standing[];
}

export default function Table({ standings }: Props) {
	return <LeagueTable standings={standings} caption="Where the two teams stand" small form noHeader noHighlight />;
}
