import { type FormEvent, useEffect, useRef } from "react";
import { browser } from "wxt/browser";
import { searchText } from "../../storage/search";
import styles from "./searchBox.module.css";
import { isSearchShortcut, searchShortcutKey, takesTyping } from "./searchShortcut";

/**
 * Searches the web with the browser's own default search engine, in this tab. The extension never
 * sees the results or picks the engine.
 */
export default function SearchBox() {
	const input = useRef<HTMLInputElement>(null);

	// "/" puts the cursor in the box, as on many sites. The browser keeps the keys while its own
	// address bar has focus, as it does when a new tab opens, so click the page first.
	useEffect(() => {
		function focusSearch(event: KeyboardEvent): void {
			const press = {
				key: event.key,
				altKey: event.altKey,
				ctrlKey: event.ctrlKey,
				metaKey: event.metaKey,
				defaultPrevented: event.defaultPrevented,
				typing: takesTyping(document.activeElement),
				dialogOpen: document.querySelector("dialog[open]") !== null,
			};
			if (!isSearchShortcut(press)) {
				return;
			}
			// Keeps the slash out of the box.
			event.preventDefault();
			input.current?.focus();
		}
		document.addEventListener("keydown", focusSearch);
		return () => {
			document.removeEventListener("keydown", focusSearch);
		};
	}, []);

	function submit(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const raw = data.get("q");
		const text = typeof raw === "string" ? searchText(raw) : undefined;
		if (text === undefined) {
			return;
		}
		browser.search.query({ text, disposition: "CURRENT_TAB" }).catch((error: unknown) => {
			console.warn("Couldn't search", error);
		});
	}

	return (
		<search className={styles.search}>
			<form className={styles.form} onSubmit={submit}>
				<label htmlFor="web-search" className="visually-hidden">
					Search the web
				</label>
				<input
					ref={input}
					id="web-search"
					className={styles.input}
					name="q"
					type="search"
					placeholder="Search the web"
					autoComplete="off"
					enterKeyHint="search"
					aria-keyshortcuts={searchShortcutKey}
				/>
				{/* Screen readers get the shortcut from aria-keyshortcuts on the field instead. */}
				<span className={styles.shortcut} aria-hidden="true">
					{searchShortcutKey}
				</span>
				<button type="submit" className={styles.button} aria-label="Search">
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
						<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
						<path d="M15.5 15.5L21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
					</svg>
				</button>
			</form>
		</search>
	);
}
