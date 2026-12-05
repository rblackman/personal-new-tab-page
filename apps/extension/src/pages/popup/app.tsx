import { type FormEvent, useEffect, useId, useState } from "react";
import { browser } from "wxt/browser";
import { findIcon } from "../../icons/findIcon";
import { iconIdFor } from "../../icons/iconIds";
import { updateIcons } from "../../storage/icons";
import {
	loadSettingsText,
	parseSettings,
	type Settings,
	saveSettings,
	settingsSyncBytes,
	syncItemQuotaBytes,
} from "../../storage/settings";
import { defaultColumnTitles, hrefProblem } from "../options/editorState";
import styles from "./popup.module.css";
import {
	addableUrl,
	type ColumnChoice,
	columnChoices,
	columnWithLink,
	suggestedName,
	withIcon,
	withLink,
} from "./quickAdd";

type State =
	| { kind: "loading" }
	/** A browser page, the new tab page or a file: nothing a link can open. */
	| { kind: "unsupported" }
	| { kind: "broken"; problem: string }
	| { kind: "ready"; url: string; title: string | undefined; settings: Settings }
	| { kind: "added"; column: string; icon: "looking" | "found" | "none" };

async function readSettings(): Promise<{ ok: true; settings: Settings } | { ok: false; problem: string }> {
	const result = parseSettings(await loadSettingsText());
	return result.ok ? { ok: true, settings: result.settings } : { ok: false, problem: result.problem };
}

async function loadState(): Promise<State> {
	const [[tab], settings] = await Promise.all([
		browser.tabs.query({ active: true, currentWindow: true }),
		readSettings(),
	]);
	if (!settings.ok) {
		return { kind: "broken", problem: settings.problem };
	}
	// The click on the toolbar button grants activeTab, which is what lets the popup read the address.
	const url = addableUrl(tab?.url);
	if (url === undefined) {
		return { kind: "unsupported" };
	}
	return { kind: "ready", url, title: tab?.title, settings: settings.settings };
}

/**
 * Looks for the site's icon and gives it to the new link. Only works when the extension may already
 * read the site; otherwise the link keeps its letter until Options finds or uploads one.
 */
async function addIcon(href: string): Promise<boolean> {
	let dataUrl: string;
	try {
		dataUrl = await findIcon(href);
	} catch {
		return false;
	}
	const id = iconIdFor(href);
	// The icon first, so the saved settings never point at an icon that isn't stored yet.
	// Another link to the same address may already have an icon, maybe an upload; keep it.
	await updateIcons((current) => (current[id] ? undefined : { ...current, [id]: dataUrl }));
	const latest = await readSettings();
	if (!latest.ok) {
		return false;
	}
	await saveSettings(withIcon(latest.settings, href, id));
	return true;
}

function openOptions(): void {
	void browser.runtime.openOptionsPage();
}

function AddForm({
	state,
	onAdded,
}: {
	state: Extract<State, { kind: "ready" }>;
	onAdded: (column: string, href: string) => void;
}) {
	const nameId = useId();
	const urlId = useId();
	const errorId = useId();
	const choices: ColumnChoice[] = columnChoices(state.settings, defaultColumnTitles);
	const [name, setName] = useState(() => suggestedName(state.title, state.url));
	const [href, setHref] = useState(state.url);
	const [column, setColumn] = useState(0);
	const [error, setError] = useState<string | undefined>();
	const [saving, setSaving] = useState(false);
	const existing = columnWithLink(state.settings, href);

	async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		const text = name.trim();
		if (!text) {
			setError("Give the link a name.");
			return;
		}
		const problem = hrefProblem(href);
		if (problem) {
			setError(problem);
			return;
		}
		const address = new URL(href.trim()).href;

		setSaving(true);
		try {
			// Read again, so a change saved in Options since the popup opened isn't lost.
			const latest = await readSettings();
			if (!latest.ok) {
				setError("Your saved links can't be read. Fix them in Options first.");
				return;
			}
			const next = withLink(latest.settings, column, { text, href: address }, defaultColumnTitles);
			if (settingsSyncBytes(next) > syncItemQuotaBytes) {
				setError("There's no room for another link. Remove some in Options first.");
				return;
			}
			await saveSettings(next);
			onAdded(choices[column]?.title ?? "your links", address);
		} catch (caught) {
			setError(caught instanceof Error ? `Not added. ${caught.message}` : "Not added.");
		} finally {
			setSaving(false);
		}
	}

	return (
		<form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
			<div className={styles.field}>
				<label htmlFor={nameId} className={styles.label}>
					Name
				</label>
				<input
					id={nameId}
					className={styles.input}
					value={name}
					onChange={(event) => setName(event.target.value)}
					aria-describedby={error ? errorId : undefined}
					autoComplete="off"
				/>
			</div>
			<div className={styles.field}>
				<label htmlFor={urlId} className={styles.label}>
					Address
				</label>
				<input
					id={urlId}
					className={styles.input}
					type="url"
					value={href}
					onChange={(event) => setHref(event.target.value)}
					aria-describedby={error ? errorId : undefined}
					autoComplete="off"
					spellCheck={false}
				/>
			</div>
			<fieldset className={styles.columns}>
				<legend className={styles.label}>Column</legend>
				{choices.map((choice) => (
					<label key={choice.index} className={styles.choice}>
						<input
							type="radio"
							name="column"
							value={choice.index}
							checked={column === choice.index}
							onChange={() => setColumn(choice.index)}
						/>
						{choice.title}
					</label>
				))}
			</fieldset>
			{existing !== undefined && <p className={styles.notice}>This page is already in {existing}.</p>}
			<p id={errorId} className={styles.error} role="alert">
				{error}
			</p>
			<div className={styles.actions}>
				<button type="button" className={styles.quiet} onClick={openOptions}>
					Options
				</button>
				<button type="submit" className={styles.primary} disabled={saving}>
					{saving ? "Adding…" : "Add link"}
				</button>
			</div>
		</form>
	);
}

/** The toolbar button's popup: adds the current tab to the new tab page's links. */
export default function App() {
	const [state, setState] = useState<State>({ kind: "loading" });

	useEffect(() => {
		loadState()
			.then(setState)
			.catch((error: unknown) => {
				setState({ kind: "broken", problem: error instanceof Error ? error.message : "Something went wrong." });
			});
	}, []);

	function added(column: string, href: string): void {
		setState({ kind: "added", column, icon: "looking" });
		addIcon(href)
			.catch(() => false)
			.then((found) => setState({ kind: "added", column, icon: found ? "found" : "none" }));
	}

	return (
		<main className={styles.popup}>
			<h1 className={styles.title}>Add to new tab</h1>
			{state.kind === "loading" && <p className={styles.hint}>Reading this tab…</p>}
			{state.kind === "unsupported" && (
				<p className={styles.hint}>This page can&apos;t be added. Open a website, then try again.</p>
			)}
			{state.kind === "broken" && (
				<div className={styles.notice} role="alert">
					<p>Your saved links can&apos;t be read, so nothing can be added.</p>
					<button type="button" className={styles.quiet} onClick={openOptions}>
						Fix them in Options
					</button>
				</div>
			)}
			{state.kind === "ready" && <AddForm state={state} onAdded={added} />}
			{state.kind === "added" && (
				<div className={styles.done} role="status">
					<p>Added to {state.column}.</p>
					{state.icon === "looking" && <p className={styles.hint}>Looking for its icon…</p>}
					{state.icon === "found" && <p className={styles.hint}>Its icon is saved too.</p>}
					{state.icon === "none" && (
						<p className={styles.hint}>It shows its first letter until Options finds or uploads an icon.</p>
					)}
					<div className={styles.actions}>
						<button type="button" className={styles.quiet} onClick={openOptions}>
							Open Options
						</button>
						<button type="button" className={styles.primary} onClick={() => window.close()}>
							Done
						</button>
					</div>
				</div>
			)}
		</main>
	);
}
