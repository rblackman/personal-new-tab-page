import type { Lineup, LineupPlayer, MatchEvent, MatchStat, ResultDetails } from "@spurs-new-tab/api-types/matchDetails";
import type Result from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import clsx from "clsx";
import type { CSSProperties } from "react";
import styles from "./details.module.css";
import { eventLabels, isGoal, minuteLabel } from "./labels";
import Updated from "./updated";

interface Props {
	details: ResultDetails;
	fixture: Result | Upcoming;
}

function EventText({ event }: { event: MatchEvent }) {
	if (event.kind === "substitution") {
		return (
			<>
				<span>{event.other ?? "Unknown player"}</span>{" "}
				<span className={styles.muted}>on for {event.player ?? "unknown player"}</span>
			</>
		);
	}

	const suffix = event.kind === "penalty" ? " (pen)" : event.kind === "ownGoal" ? " (OG)" : "";
	return (
		<>
			<span className={clsx(isGoal(event.kind) && styles.strong)}>
				{event.player ?? "Unknown player"}
				{suffix}
			</span>
			{isGoal(event.kind) && event.other && <span className={styles.muted}> assist {event.other}</span>}
			{event.kind === "var" && <span className={styles.muted}> {event.detail}</span>}
		</>
	);
}

function Timeline({ events, fixture }: { events: MatchEvent[]; fixture: Result | Upcoming }) {
	if (events.length === 0) {
		return <p className={styles.muted}>No goals, cards or substitutions recorded.</p>;
	}

	return (
		<ol className={styles.timeline}>
			{events.map((event, index) => {
				const team = event.side === "home" ? fixture.home : fixture.away;
				return (
					// Events have no id upstream; their order never changes once sorted.
					// biome-ignore lint/suspicious/noArrayIndexKey: see above.
					<li key={index} className={clsx(styles.event, styles[event.side])}>
						<span className={styles.clock}>
							<span className={clsx(styles.marker, styles[event.kind])} aria-hidden="true" />
							{minuteLabel(event)}
						</span>
						<span className={styles.eventText}>
							<span className="visually-hidden">
								{eventLabels[event.kind]}, {team.shortName}:{" "}
							</span>
							<EventText event={event} />
						</span>
					</li>
				);
			})}
		</ol>
	);
}

function Stats({ stats, fixture }: { stats: MatchStat[]; fixture: Result | Upcoming }) {
	if (stats.length === 0) {
		return null;
	}

	return (
		<section aria-labelledby="match-stats" className={styles.section}>
			<h3 id="match-stats" className={styles.heading}>
				Stats
			</h3>
			<table className={styles.stats}>
				<thead className="visually-hidden">
					<tr>
						<th scope="col">{fixture.home.shortName}</th>
						<th scope="col">Stat</th>
						<th scope="col">{fixture.away.shortName}</th>
					</tr>
				</thead>
				<tbody>
					{stats.map((stat) => (
						<tr key={stat.label} style={{ "--home-share": stat.homeShare } as CSSProperties}>
							<td className={styles.statValue}>{stat.home}</td>
							<th scope="row" className={styles.statLabel}>
								{stat.label}
							</th>
							<td className={clsx(styles.statValue, styles.end)}>{stat.away}</td>
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}

function Player({ player }: { player: LineupPlayer }) {
	return (
		<li className={styles.player}>
			<span className={styles.number}>{player.number ?? ""}</span>
			<span className={styles.playerName}>
				{player.name}
				{player.captain && (
					<>
						{" "}
						<abbr title="Captain" className={styles.muted}>
							(c)
						</abbr>
					</>
				)}
			</span>
			{player.rating !== null && (
				<span className={styles.rating}>
					<span className="visually-hidden">rating </span>
					{player.rating.toFixed(1)}
				</span>
			)}
		</li>
	);
}

function TeamSheet({ name, lineup }: { name: string; lineup: Lineup | null }) {
	return (
		<div className={styles.teamSheet}>
			<h4 className={styles.subheading}>
				{name}
				{lineup?.formation && <span className={styles.muted}> {lineup.formation}</span>}
			</h4>
			{lineup ? (
				<>
					<ol className={styles.players} aria-label={`${name} starting eleven`}>
						{lineup.startXI.map((player) => (
							<Player key={`${player.number}-${player.name}`} player={player} />
						))}
					</ol>
					{lineup.substitutes.length > 0 && (
						<details className={styles.subs}>
							<summary>Substitutes</summary>
							<ul className={styles.players}>
								{lineup.substitutes.map((player) => (
									<Player key={`${player.number}-${player.name}`} player={player} />
								))}
							</ul>
						</details>
					)}
					{lineup.coach && <p className={styles.muted}>Manager: {lineup.coach}</p>}
				</>
			) : (
				<p className={styles.muted}>Not available.</p>
			)}
		</div>
	);
}

/** What happened in a match: the goals, cards and subs, the stats, and both team sheets. */
export default function ResultView({ details, fixture }: Props) {
	const { home, away } = details.lineups;
	const hasLineups = home !== null || away !== null;

	return (
		<div className={styles.view}>
			<section aria-labelledby="match-events" className={styles.section}>
				<h3 id="match-events" className={styles.heading}>
					Timeline
				</h3>
				<Timeline events={details.events} fixture={fixture} />
			</section>
			<Stats stats={details.stats} fixture={fixture} />
			{hasLineups && (
				<section aria-labelledby="match-lineups" className={styles.section}>
					<h3 id="match-lineups" className={styles.heading}>
						Lineups
					</h3>
					<div className={styles.columns}>
						<TeamSheet name={fixture.home.shortName} lineup={home} />
						<TeamSheet name={fixture.away.shortName} lineup={away} />
					</div>
				</section>
			)}
			<Updated details={details} />
		</div>
	);
}
