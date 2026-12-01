import type { Standing } from "@spurs-new-tab/api-types/table";
import clsx from "clsx";
import highlightTeam from "../../consts/highlightTeam";
import Form from "./form";
import styles from "./leagueTableRow.module.css";
import { zoneFor } from "./zones";

interface Props extends Standing {
	small: boolean;
	form: boolean;
	noHighlight: boolean;
}

export default function LeagueTableRow({ team, stats, small, form, noHighlight }: Props) {
	const { id, shortName, logo } = team;
	const {
		currentPosition,
		goalDifference,
		goalsFor,
		goalsAgainst,
		points,
		gamesPlayed,
		win,
		draw,
		loss,
		form: leagueForm,
		standingModifier,
	} = stats;
	const zone = zoneFor(standingModifier);

	return (
		<tr className={clsx(highlightTeam === id && !noHighlight && styles.highlight)}>
			<td className={clsx(styles.smr, styles.modifier, zone && styles[zone.key])} title={zone?.label}>
				{currentPosition}
				{zone && <span className="visually-hidden">, {zone.label} place</span>}
			</td>
			<th scope="row" className={clsx(styles.lg, styles.teamCell)}>
				<span className={styles.team}>
					{/* The team's name is right beside its crest. */}
					<img className={styles.img} src={logo} alt="" />
					<span>{shortName}</span>
				</span>
			</th>
			{!small && <td className={styles.smr}>{gamesPlayed}</td>}
			{!small && <td className={styles.smr}>{win}</td>}
			{!small && <td className={styles.smr}>{draw}</td>}
			{!small && <td className={styles.smr}>{loss}</td>}
			{!small && (
				<td className={styles.smr}>
					{goalsFor}/{goalsAgainst}
				</td>
			)}
			{!small && <td className={styles.smr}>{goalDifference}</td>}
			{form && (
				<td>
					<Form leagueForm={leagueForm} />
				</td>
			)}
			<td className={styles.smr}>{points}</td>
		</tr>
	);
}
