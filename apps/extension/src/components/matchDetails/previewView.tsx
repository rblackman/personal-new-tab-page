import type { Injury, PreviewDetails } from "@spurs-new-tab/api-types/matchDetails";
import type Result from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import standingsForFixture from "../../helpers/standingsForFixture";
import { matchDataAtom } from "../../state/atoms";
import LeagueTable from "../leagueTable/leagueTable";
import styles from "./details.module.css";
import Updated from "./updated";

interface Props {
	details: PreviewDetails;
	fixture: Result | Upcoming;
}

function Meetings({ meetings }: { meetings: Result[] }) {
	if (meetings.length === 0) {
		return <p className={styles.muted}>No recent meetings found.</p>;
	}

	return (
		<ol className={styles.meetings}>
			{meetings.map((meeting) => (
				<li key={meeting.id ?? meeting.date} className={styles.meeting}>
					<span className={styles.meetingDate}>{dayjs(meeting.date).format("MMM D, YYYY")}</span>
					<span className={styles.meetingHome}>{meeting.home.shortName}</span>
					<span className={styles.meetingScore}>
						{meeting.score.home}
						<span aria-hidden="true">{"–"}</span>
						<span className="visually-hidden"> to </span>
						{meeting.score.away}
					</span>
					<span className={styles.meetingAway}>{meeting.away.shortName}</span>
					<span className={styles.meetingCompetition}>{meeting.competition.name}</span>
				</li>
			))}
		</ol>
	);
}

function TeamNews({ name, injuries }: { name: string; injuries: Injury[] }) {
	return (
		<div className={styles.teamSheet}>
			<h4 className={styles.subheading}>{name}</h4>
			{injuries.length === 0 ? (
				<p className={styles.muted}>No absences reported.</p>
			) : (
				<ul className={styles.news}>
					{injuries.map((injury) => (
						<li key={injury.player}>
							<span className={styles.strong}>{injury.player}</span>{" "}
							<span className={injury.status === "out" ? styles.out : styles.doubt}>
								{injury.status === "out" ? "Out" : "Doubtful"}
							</span>
							{injury.reason && <span className={styles.muted}>, {injury.reason.toLowerCase()}</span>}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

/** A match still to come: where the teams stand, how they've done against each other, who's missing. */
export default function PreviewView({ details, fixture }: Props) {
	const data = useAtomValue(matchDataAtom);
	const standings = data ? standingsForFixture(data.table.fullTable, fixture) : [];
	const home = details.injuries.filter((injury) => injury.side === "home");
	const away = details.injuries.filter((injury) => injury.side === "away");

	return (
		<div className={styles.view}>
			{standings.length > 0 && (
				<section aria-labelledby="match-table" className={styles.section}>
					<h3 id="match-table" className={styles.heading}>
						League table
					</h3>
					<LeagueTable standings={standings} caption="Where the two teams stand" form />
				</section>
			)}
			<section aria-labelledby="match-meetings" className={styles.section}>
				<h3 id="match-meetings" className={styles.heading}>
					Last meetings
				</h3>
				<Meetings meetings={details.headToHead} />
			</section>
			<section aria-labelledby="match-news" className={styles.section}>
				<h3 id="match-news" className={styles.heading}>
					Team news
				</h3>
				{details.injuries.length === 0 ? (
					// Upstream's injury data leaves out some competitions, such as the domestic cups, so an
					// empty list doesn't mean both squads are fit.
					<p className={styles.muted}>No team news is available for this match.</p>
				) : (
					<div className={styles.columns}>
						<TeamNews name={fixture.home.shortName} injuries={home} />
						<TeamNews name={fixture.away.shortName} injuries={away} />
					</div>
				)}
			</section>
			{details.referee && <p className={styles.muted}>Referee: {details.referee}</p>}
			<Updated details={details} />
		</div>
	);
}
