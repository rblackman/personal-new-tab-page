import clsx from "clsx";
import { Switch } from "react-aria-components";
import styles from "./options.module.css";

interface Props {
	show: boolean;
	onChange: (show: boolean) => void;
}

/** Whether the new tab page shows a search box under the clock. */
export default function SearchToggle({ show, onChange }: Props) {
	return (
		<div className={clsx(styles.searchSetting)}>
			<h2 className={clsx(styles.sectionTitle)} id="search-title">
				Search
			</h2>
			<Switch className={clsx(styles.switch)} isSelected={show} onChange={onChange} aria-describedby="search-hint">
				<span className={clsx(styles.switchTrack)} aria-hidden="true">
					<span className={clsx(styles.switchThumb)} />
				</span>
				Show a search box on the new tab page
			</Switch>
			<p className={clsx(styles.hint)} id="search-hint">
				It searches with your browser&apos;s default search engine.
			</p>
		</div>
	);
}
