import type Result from "@spurs-new-tab/api-types/result";
import { isResult } from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { useState } from "react";
import Card from "../../components/card/card";
import MatchDate from "../../components/fixture/matchInfo";
import Matchup from "../../components/fixture/matchup";
import Table from "../../components/fixture/table";
import MatchDialog from "../../components/matchDetails/matchDialog";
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
	// Details are only fetched once the dialog opens, so the page itself costs no extra calls.
	const [detailsOpen, setDetailsOpen] = useState(false);
	const { id } = fixture;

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
				{id !== undefined && (
					<button
						type="button"
						className={styles.detailsButton}
						onClick={() => setDetailsOpen(true)}
						title={hasScore ? "Match details" : "Match preview"}
					>
						<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
							<circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
							<circle cx="8" cy="4.9" r="1" fill="currentColor" />
							<path d="M8 7.25v4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
						</svg>
						<span className="visually-hidden">
							{hasScore ? "Match details" : "Match preview"} for {fixture.home.shortName} vs {fixture.away.shortName}
						</span>
					</button>
				)}
			</div>
			{id !== undefined && (
				<MatchDialog fixture={fixture} id={id} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
			)}
		</Card>
	);
}
