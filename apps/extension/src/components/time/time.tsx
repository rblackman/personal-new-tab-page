import formatTime from "../../helpers/formatTime";
import styles from "./time.module.css";

export interface TimeProps {
	time: Date;
}

/** The clock at the top of the page. It updates quietly, so it isn't a live region. */
export default function Time({ time }: TimeProps) {
	return (
		<time className={styles.time} dateTime={time.toISOString()}>
			{formatTime(time)}
		</time>
	);
}
