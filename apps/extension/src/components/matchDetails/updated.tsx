import type MatchDetails from "@spurs-new-tab/api-types/matchDetails";
import formatTime from "../../helpers/formatTime";
import styles from "./details.module.css";

/** When the data was fetched upstream, and the referee for a result. */
export default function Updated({ details }: { details: MatchDetails }) {
	return (
		<p className={styles.updated}>
			{details.kind === "result" && details.referee && <>Referee: {details.referee}. </>}
			Updated {formatTime(details.timestamp)}.
		</p>
	);
}
