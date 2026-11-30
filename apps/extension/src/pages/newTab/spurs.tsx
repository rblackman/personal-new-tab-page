import { useAtomValue } from "jotai";
import { Suspense } from "react";
import Card from "../../components/card/card";
import CardBoundary from "../../components/cardBoundary/cardBoundary";
import GridItem from "../../components/grid/gridItem";
import LeagueTable from "../../components/leagueTable/leagueTable";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import { lastResultAtom, matchDataAtom, nextFixturesAtom } from "../../state/atoms";
import Fixture from "./fixture";
import MatchDataStatus from "./matchDataStatus";
import styles from "./spurs.module.css";

function TableCard() {
	const data = useAtomValue(matchDataAtom);
	if (!data) {
		// Nothing fetched yet; the status card says why if it failed.
		return <SkeletonCard label="league table" lines={6} />;
	}
	return (
		<Card>
			<LeagueTable standings={data.table.abbreviatedTable} />
		</Card>
	);
}

function LastResult() {
	const result = useAtomValue(lastResultAtom);
	return result ? <Fixture fixture={result} /> : null;
}

function NextFixtures() {
	const fixtures = useAtomValue(nextFixturesAtom);
	return fixtures.map((fixture) => <Fixture key={`${fixture.date}-${fixture.home.id}`} fixture={fixture} />);
}

export default function Spurs() {
	return (
		<GridItem location="bottom">
			<div className={styles.infoGrid}>
				<div className={styles.status}>
					<Suspense fallback={null}>
						<MatchDataStatus />
					</Suspense>
				</div>
				<CardBoundary label="league table" lines={6}>
					<TableCard />
				</CardBoundary>
				<CardBoundary label="last result">
					<LastResult />
				</CardBoundary>
				<CardBoundary label="next fixtures">
					<NextFixtures />
				</CardBoundary>
			</div>
		</GridItem>
	);
}
