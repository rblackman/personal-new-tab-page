import type { Standing } from "@spurs-new-tab/api-types/table";
import clsx from "clsx";
import styles from "./leagueTable.module.css";
import LeagueTableRow from "./leagueTableRow";
import rowStyles from "./leagueTableRow.module.css";
import { zones } from "./zones";

interface Props {
	standings: Standing[];
	/** Names the table for screen readers. */
	caption: string;
	small?: true | undefined;
	form?: true | undefined;
	noHeader?: true | undefined;
	noHighlight?: true | undefined;
	/** Lists the league zones shown, under the table. */
	legend?: true | undefined;
}

/** A short column heading on screen, and the full words for screen readers. */
function Heading({ short, full, end }: { short: string; full: string; end?: boolean }) {
	return (
		<th scope="col" className={clsx(end && styles.r)} title={full}>
			<span aria-hidden="true">{short}</span>
			<span className="visually-hidden">{full}</span>
		</th>
	);
}

export default function LeagueTable({ standings, caption, small, form, noHeader, noHighlight, legend }: Props) {
	const theadClass = clsx(!!noHeader && "visually-hidden");
	const shownZones = legend
		? zones.filter(({ zone }) => standings.some(({ stats }) => stats.standingModifier === zone))
		: [];

	return (
		<>
			<div className={styles.scroll}>
				<table className={clsx(styles.table, small && styles.small)}>
					<caption className="visually-hidden">{caption}</caption>
					<thead className={theadClass}>
						<tr>
							<Heading short="#" full="Position" end />
							<th scope="col">
								<span className="visually-hidden">Team</span>
							</th>
							{!small && <Heading short="PL" full="Played" end />}
							{!small && <Heading short="W" full="Won" end />}
							{!small && <Heading short="D" full="Drawn" end />}
							{!small && <Heading short="L" full="Lost" end />}
							{!small && <Heading short="+/-" full="Goals for and against" end />}
							{!small && <Heading short="GD" full="Goal difference" end />}
							{!!form && (
								<th scope="col" className={styles.r}>
									Form
								</th>
							)}
							<th scope="col" className={styles.r}>
								Points
							</th>
						</tr>
					</thead>
					<tbody>
						{standings.map(({ team: { id, ...team }, ...rest }) => (
							<LeagueTableRow
								key={id}
								small={!!small}
								form={!!form}
								noHighlight={!!noHighlight}
								team={{ ...team, id }}
								{...rest}
							/>
						))}
					</tbody>
				</table>
			</div>
			{shownZones.length > 0 && (
				<ul className={styles.legend} aria-label="League zones">
					{shownZones.map(({ key, label }) => (
						<li key={key} className={styles.legendItem}>
							<span className={clsx(styles.legendMark, rowStyles[key])} aria-hidden="true" />
							{label}
						</li>
					))}
				</ul>
			)}
		</>
	);
}
