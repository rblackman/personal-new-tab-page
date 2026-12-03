import styles from "./searchBox.module.css";

/**
 * Takes the search box's room while the setting that shows it loads, so the clock beside it stays
 * put. It is empty and hidden from screen readers: there is nothing to announce yet.
 */
export default function SearchPlaceholder() {
	return <div className={styles.search} aria-hidden="true" />;
}
