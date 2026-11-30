import { useAtomValue } from "jotai";
import Button from "../../components/button/button";
import Card from "../../components/card/card";
import formatTime from "../../helpers/formatTime";
import { matchDataAtom, matchDataErrorAtom } from "../../state/atoms";
import { requestRefresh } from "../../storage/messages";
import styles from "./matchDataStatus.module.css";

/** Says so when the latest update failed, with a way to try again. Shows nothing otherwise. */
export default function MatchDataStatus() {
	const data = useAtomValue(matchDataAtom);
	const error = useAtomValue(matchDataErrorAtom);

	if (!error) {
		return null;
	}

	return (
		<Card>
			<div className={styles.status} role="status">
				<p>
					{data
						? `Showing match data from ${formatTime(data.updated)}. The latest update failed: ${error.message}`
						: `Couldn't load match data: ${error.message}`}
				</p>
				<Button buttonType="button" variant="teal" outline callback={() => void requestRefresh()}>
					Try again
				</Button>
			</div>
		</Card>
	);
}
