import type Result from "@spurs-new-tab/api-types/result";
import { isResult } from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import Card from "../../components/card/card";
import MatchDate from "../../components/fixture/matchInfo";
import Matchup from "../../components/fixture/matchup";
import Table from "../../components/fixture/table";
import standingsForFixture from "../../helpers/standingsForFixture";
import { matchDataAtom } from "../../state/atoms";
import styles from "./fixture.module.css";

interface Props {
	fixture: Result | Upcoming;
	/** The card's heading, for screen readers: "Last result", "Next fixture" and so on. */
	label: string;
}

export default function Fixture({ fixture, label }: Props) {
	const data = useAtomValue(matchDataAtom);
	const hasScore = isResult(fixture);
	const standings = hasScore || !data ? [] : standingsForFixture(data.table.fullTable, fixture);

	return (
		<Card>
			<h3 className="visually-hidden">{label}</h3>
			<div className={clsx(styles.fixtureWrap, hasScore && styles.past)}>
				<Matchup fixture={fixture} />
				<div className={styles.info}>
					<MatchDate date={fixture.date} venue={fixture.venue} inPast={hasScore} />
				</div>
				{standings.length > 0 && (
					<div className={styles.table}>
						<Table standings={standings} />
					</div>
				)}
			</div>
		</Card>
	);
}
