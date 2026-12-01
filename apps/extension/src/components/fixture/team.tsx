import clsx from "clsx";
import styles from "./team.module.css";

interface Props {
	name: string;
	logo: string;
	team: "home" | "away";
}

export default function Team({ name, logo, team }: Props) {
	const classes = clsx(team === "home" && styles.home, team === "away" && styles.away);

	return (
		<div className={classes}>
			{/* The team's name is right below its crest. */}
			<img src={logo} alt="" className={styles.img} />
			<p className={styles.teamName}>{name}</p>
		</div>
	);
}
