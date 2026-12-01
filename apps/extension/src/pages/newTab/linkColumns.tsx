import { useAtomValue } from "jotai";
import { browser } from "wxt/browser";
import Card from "../../components/card/card";
import GridItem from "../../components/grid/gridItem";
import LinkList from "../../components/linkList/linkList";
import { settingsAtom } from "../../state/atoms";
import styles from "./linkColumns.module.css";

export default function LinkColumns() {
	const result = useAtomValue(settingsAtom);
	const [left, right] = result.settings;

	if (!result.ok) {
		return (
			<GridItem location="left">
				<Card>
					<div className={styles.notice} role="alert">
						<p>Your links couldn&apos;t be loaded, so none are shown.</p>
						<pre className={styles.problem}>{result.problem}</pre>
						<button type="button" className={styles.linkButton} onClick={() => void browser.runtime.openOptionsPage()}>
							Fix them in Options
						</button>
					</div>
				</Card>
			</GridItem>
		);
	}

	if (result.settings.length === 0) {
		return (
			<GridItem location="left">
				<Card>
					<div className={styles.notice}>
						<p>No links saved yet.</p>
						<button type="button" className={styles.linkButton} onClick={() => void browser.runtime.openOptionsPage()}>
							Add them in Options
						</button>
					</div>
				</Card>
			</GridItem>
		);
	}

	return (
		<>
			{left && <LinkList {...left} placement="left" />}
			{right && <LinkList {...right} placement="right" />}
		</>
	);
}
