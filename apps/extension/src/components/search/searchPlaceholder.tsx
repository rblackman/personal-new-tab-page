import clsx from "clsx";
import styles from "./searchBox.module.css";

/**
 * Takes the search box's room while the setting that shows it loads, so the clock beside it stays
 * put and, when the header wraps, the cards below don't move down. It is empty and hidden from screen
 * readers: there is nothing to announce yet.
 */
export default function SearchPlaceholder() {
	return <div className={clsx(styles.search, styles.placeholder)} aria-hidden="true" />;
}
