import { useAtomValue } from "jotai";
import { Suspense } from "react";
import Card from "../../components/card/card";
import CardBoundary from "../../components/cardBoundary/cardBoundary";
import GridItem from "../../components/grid/gridItem";
import LeagueTable from "../../components/leagueTable/leagueTable";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import { matchDataAtom } from "../../state/atoms";
import Fixture from "./fixture";
import MatchDataStatus from "./matchDataStatus";
import styles from "./spurs.module.css";

/** About the height of a fixture card: teams, date and venue, and the mini table. */
const fixtureLines = 7;

// Until the first fetch succeeds, each card keeps its skeleton; the status card says why if it failed.

function TableCard() {
	const data = useAtomValue(matchDataAtom);
	if (!data) {
		return <SkeletonCard label="league table" lines={6} />;
	}
	return (
		<Card>
			<LeagueTable standings={data.table.abbreviatedTable} />
		</Card>
	);
}

function LastResult() {
	const data = useAtomValue(matchDataAtom);
	if (!data) {
		return <SkeletonCard label="last result" lines={fixtureLines} />;
	}
	const result = data.previousMatches[0];
	return result ? <Fixture fixture={result} /> : null;
}

interface NextFixtureProps {
	/** 0 for the next match, 1 for the one after. */
	index: number;
}

function NextFixture({ index }: NextFixtureProps) {
	const data = useAtomValue(matchDataAtom);
	if (!data) {
		return <SkeletonCard label="next fixture" lines={fixtureLines} />;
	}
	const fixture = data.upcomingMatches[index];
	return fixture ? <Fixture fixture={fixture} /> : null;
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
				<CardBoundary label="last result" lines={fixtureLines}>
					<LastResult />
				</CardBoundary>
				<CardBoundary label="next fixture" lines={fixtureLines}>
					<NextFixture index={0} />
				</CardBoundary>
				<CardBoundary label="fixture after next" lines={fixtureLines}>
					<NextFixture index={1} />
				</CardBoundary>
			</div>
		</GridItem>
	);
}
