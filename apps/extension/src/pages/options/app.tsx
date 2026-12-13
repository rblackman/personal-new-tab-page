import clsx from "clsx";
import { Suspense, use, useEffect, useState } from "react";
import { Button, Label, Meter } from "react-aria-components";
import Layout from "../../components/layout/layout";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import { iconFor, iconIdFor, iconsToSave, pruneIcons } from "../../icons/iconIds";
import { syncedIconsBudgetBytes, syncedIconsBytes, withSyncedIcons } from "../../icons/syncedIcons";
import {
	type BackgroundId,
	enabledBackgrounds,
	hiddenFromEnabled,
	loadHiddenBackgrounds,
	saveHiddenBackgrounds,
} from "../../storage/backgrounds";
import { type Icons, loadIcons, loadSyncedIcons, saveIconsOnly, saveSettingsWithIcons } from "../../storage/icons";
import { loadShowSearch, saveShowSearch } from "../../storage/search";
import {
	loadStoredSettings,
	parseSettings,
	type Settings,
	settingsSyncBytes,
	settingsText,
	stringifySettings,
	syncItemQuotaBytes,
} from "../../storage/settings";
import { applyTheme, loadTheme, saveTheme, type Theme } from "../../storage/theme";
import BackgroundPicker from "./backgroundPicker";
import ColumnEditor from "./columnEditor";
import {
	type DraftColumn,
	type DraftLink,
	draftProblem,
	emptyLink,
	fromDraft,
	linksWithoutIcon,
	moveLinks,
	normalizeSettings,
	putLink,
	removeColumn,
	removeLink,
	setColumnTitle,
	shownColumnCount,
	toDraft,
} from "./editorState";
import JsonPanel from "./jsonPanel";
import LinkDialog, { type IconChange } from "./linkDialog";
import styles from "./options.module.css";
import SearchToggle from "./searchToggle";
import ThemePicker from "./themePicker";
import { describeFinder, useIconFinder } from "./useIconFinder";

interface Stored {
	/** The synced settings exactly as stored, which may not be text. */
	raw: unknown;
	icons: Icons;
	/** Icons shared through sync storage; see storage/icons.ts. */
	shared: Icons;
	hiddenBackgrounds: BackgroundId[];
	theme: Theme;
	showSearch: boolean;
}

interface Saved {
	settings: Settings;
	icons: Icons;
	backgrounds: BackgroundId[];
	theme: Theme;
	showSearch: boolean;
}

type Status = { kind: "idle" } | { kind: "info"; text: string } | { kind: "error"; text: string };

/** "1 icon is" or "3 icons are". */
function iconsAre(count: number): string {
	return count === 1 ? "1 icon is" : `${count} icons are`;
}

/**
 * How many of the links' saved icons other computers get, and how many stay on this one because
 * they didn't fit the sync budget or were saved before icons started syncing.
 */
function describeSharing(columns: DraftColumn[], icons: Icons, shared: Icons): string {
	const ids = new Set(columns.flatMap((column) => column.links).map((link) => iconIdFor(link.href)));
	const sharedCount = [...ids].filter((id) => shared[id] !== undefined).length;
	const localOnly = [...ids].filter((id) => shared[id] === undefined && icons[id] !== undefined).length;
	if (sharedCount === 0 && localOnly === 0) {
		return "";
	}
	const kilobytes = Math.ceil(syncedIconsBytes(shared) / 1024);
	const budget = syncedIconsBudgetBytes / 1024;
	const sharing = `${iconsAre(sharedCount)} shared with your other computers, using ${kilobytes} of ${budget} KB.`;
	if (localOnly === 0) {
		return sharing;
	}
	return `${sharing} ${iconsAre(localOnly)} only on this computer.`;
}

/** Same icons, ignoring the order they were added in. */
function sameIcons(a: Icons, b: Icons): boolean {
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

function Editor({ stored }: { stored: Promise<Stored> }) {
	const initial = use(stored);
	const [loaded] = useState(() => parseSettings(initial.raw));
	// Shared icons win over this browser's own; the background worker copies them in as they arrive,
	// and this covers any that landed just before the page opened.
	const [startIcons] = useState(() => withSyncedIcons(initial.icons, initial.shared));
	const [saved, setSaved] = useState<Saved>(() => ({
		settings: normalizeSettings(loaded.settings),
		icons: pruneIcons(startIcons, loaded.settings),
		backgrounds: enabledBackgrounds(initial.hiddenBackgrounds),
		theme: initial.theme,
		showSearch: initial.showSearch,
	}));
	const [backgrounds, setBackgrounds] = useState<BackgroundId[]>(saved.backgrounds);
	const [theme, setTheme] = useState<Theme>(saved.theme);
	const [showSearch, setShowSearch] = useState(saved.showSearch);
	const [columns, setColumns] = useState<DraftColumn[]>(() => toDraft(loaded.settings));
	const [icons, setIcons] = useState<Icons>(startIcons);
	const [shared, setShared] = useState<Icons>(initial.shared);
	/**
	 * The icons as loaded or last saved, unpruned, so an icon that arrived before its link isn't
	 * taken for one changed here.
	 */
	const [baseIcons, setBaseIcons] = useState<Icons>(startIcons);
	/** Ids whose icon was removed here since the last save; see iconsToSave. */
	const [removedIcons, setRemovedIcons] = useState<string[]>([]);
	const [editing, setEditing] = useState<{ columnKey: string; link: DraftLink; isNew: boolean } | undefined>();
	const [status, setStatus] = useState<Status>({ kind: "idle" });
	const [saving, setSaving] = useState(false);
	const [brokenSaved, setBrokenSaved] = useState(!loaded.ok);

	// A found icon only changes this browser's icons; the synced settings stay as they are.
	const finder = useIconFinder(({ href, dataUrl }) => {
		const id = iconIdFor(href);
		// Another link to the same address may already have an icon, maybe an upload; keep it.
		setIcons((current) => (current[id] ? current : { ...current, [id]: dataUrl }));
	});
	const missingIcons = linksWithoutIcon(columns, (link) => iconFor(icons, link) !== undefined);

	const settings = fromDraft(columns);
	const bytes = settingsSyncBytes(settings);
	const overQuota = bytes > syncItemQuotaBytes;
	const dirty =
		brokenSaved ||
		stringifySettings(settings) !== stringifySettings(saved.settings) ||
		// The saved icons can include ones for links another computer added since this page loaded.
		!sameIcons(pruneIcons(icons, settings), pruneIcons(saved.icons, settings)) ||
		removedIcons.length > 0 ||
		backgrounds.join() !== saved.backgrounds.join() ||
		theme !== saved.theme ||
		showSearch !== saved.showSearch;

	// Shows the chosen theme on this page straight away, before it's saved.
	useEffect(() => {
		applyTheme(theme);
	}, [theme]);

	useEffect(() => {
		if (!dirty) {
			return;
		}
		function warn(event: BeforeUnloadEvent): void {
			event.preventDefault();
		}
		window.addEventListener("beforeunload", warn);
		return () => {
			window.removeEventListener("beforeunload", warn);
		};
	}, [dirty]);

	function update(next: (current: DraftColumn[]) => DraftColumn[]): void {
		setColumns(next);
		setStatus({ kind: "idle" });
	}

	function saveLink(link: DraftLink, iconChange: IconChange): void {
		if (!editing) {
			return;
		}
		// Icons live on this browser, under the id for the link's address, so they never change the
		// synced settings. An edited address drops the link's old `icon`, which names the old site.
		const id = iconIdFor(link.href);
		const moved = id !== iconIdFor(editing.link.href);
		const icon = moved ? undefined : link.icon;
		if (iconChange.kind === "set") {
			setIcons((current) => ({ ...current, [id]: iconChange.dataUrl }));
		} else if (iconChange.kind === "remove") {
			// Both addresses, in case it changed too. Ids no link's address has are pruned on save.
			const ids = [...new Set([iconIdFor(editing.link.href), id])];
			setIcons((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !ids.includes(key))));
			setRemovedIcons((current) => [...new Set([...current, ...ids])]);
		} else {
			// A kept icon follows the link to its new address, unless that address has one already.
			const kept = iconFor(icons, editing.link);
			if (moved && kept) {
				setIcons((current) => (current[id] ? current : { ...current, [id]: kept }));
			}
		}
		const columnKey = editing.columnKey;
		update((current) => putLink(current, columnKey, { ...link, icon }));
		setEditing(undefined);
	}

	async function save(): Promise<void> {
		const problem = draftProblem(columns);
		if (problem) {
			setStatus({ kind: "error", text: `Not saved. ${problem}` });
			return;
		}
		if (overQuota) {
			setStatus({
				kind: "error",
				text: "Not saved. The links are larger than the browser lets one synced item be. Remove some links or sub-links.",
			});
			return;
		}

		setSaving(true);
		try {
			// Icons merge into what's stored, so an icon the popup or another options page stored
			// meanwhile stays (see iconsToSave). The synced links, theme, backgrounds and search box are
			// written only when changed here, so a page opened before another computer changed them
			// doesn't put the old ones back.
			const linksChanged = brokenSaved || stringifySettings(settings) !== stringifySettings(saved.settings);
			// Only icons found, uploaded or moved on this page are shared; the rest of the page's copy
			// may be older than what another computer shared since it loaded.
			const intended = Object.keys(icons).filter((id) => icons[id] !== baseIcons[id]);
			const removed = removedIcons.filter((id) => icons[id] === undefined);
			const keptIcons = linksChanged
				? ((await saveSettingsWithIcons(
						async (current) => ({
							icons: iconsToSave(current, saved.icons, icons, removedIcons, settings),
							settings,
						}),
						{ intended, removed },
					)) ?? {})
				: await saveIconsOnly((current, latest) => iconsToSave(current, saved.icons, icons, removedIcons, latest), {
						intended,
						removed,
					});
			if (backgrounds.join() !== saved.backgrounds.join()) {
				await saveHiddenBackgrounds(hiddenFromEnabled(backgrounds));
			}
			if (theme !== saved.theme) {
				await saveTheme(theme);
			}
			if (showSearch !== saved.showSearch) {
				await saveShowSearch(showSearch);
			}
			setSaved({ settings, icons: keptIcons, backgrounds, theme, showSearch });
			setIcons(keptIcons);
			setBaseIcons(keptIcons);
			// Saved already, so a failed read only leaves the sharing count as it was.
			loadSyncedIcons().then(setShared, (error: unknown) => {
				console.warn("Couldn't read the shared icons", error);
			});
			setRemovedIcons([]);
			setBrokenSaved(false);
			setStatus({ kind: "info", text: "Saved. Open a new tab to see the changes." });
		} catch (error) {
			const detail = error instanceof Error ? ` ${error.message}` : "";
			setStatus({ kind: "error", text: `Not saved.${detail}` });
		} finally {
			setSaving(false);
		}
	}

	function discard(): void {
		setColumns(toDraft(saved.settings));
		setIcons(saved.icons);
		setRemovedIcons([]);
		setBackgrounds(saved.backgrounds);
		setTheme(saved.theme);
		setShowSearch(saved.showSearch);
		setStatus({ kind: "info", text: "Changes discarded." });
	}

	const extraColumns = columns.length > shownColumnCount;

	return (
		<>
			{brokenSaved && (
				<div className={clsx(styles.alert)} role="alert">
					<p>Your saved links couldn&apos;t be read, so the form starts empty. Saving replaces them.</p>
					<pre className={clsx(styles.error)}>{loaded.ok ? "" : loaded.problem}</pre>
					<p>The saved text is in the JSON section below if you&apos;d rather fix it there.</p>
				</div>
			)}

			<div className={clsx(styles.toolbar)}>
				<p className={clsx(styles.intro)}>
					Drag links to reorder them or move them between columns. With a keyboard, focus a link&apos;s handle, press
					Enter, then use the arrow keys.
				</p>
				<div className={clsx(styles.buttonRow)}>
					<Button
						className={clsx(styles.button)}
						isDisabled={missingIcons.length === 0 || finder.state.kind === "working"}
						onPress={() => finder.find(missingIcons.map((link) => ({ key: link.key, href: link.href })))}
					>
						Find icons for links without one
					</Button>
					{finder.state.kind === "needsAccess" && (
						<Button className={clsx(styles.button)} onPress={finder.allowMore}>
							Allow access
						</Button>
					)}
				</div>
				<p className={clsx(styles.hint)} role="status">
					{describeFinder(finder.state, 2)}
				</p>
				<p className={clsx(styles.hint)}>{describeSharing(columns, saved.icons, shared)}</p>
			</div>

			{extraColumns && (
				<p className={clsx(styles.notice)}>
					The new tab page shows the first two columns. Move links into them, or remove the extra columns.
				</p>
			)}

			<div className={clsx(styles.columns)}>
				{columns.map((column, index) => (
					<ColumnEditor
						key={column.key}
						column={column}
						index={index}
						icons={icons}
						isExtra={index >= shownColumnCount}
						onTitleChange={(title) => update((current) => setColumnTitle(current, column.key, title))}
						onMove={(keys, target) => update((current) => moveLinks(current, keys, target))}
						onEdit={(link) => setEditing({ columnKey: column.key, link, isNew: false })}
						onRemove={(link) => {
							setColumns((current) => removeLink(current, link.key));
							setStatus({
								kind: "info",
								text: `Removed ${link.text || "the link"}. Discard changes to bring it back.`,
							});
						}}
						onAdd={() => setEditing({ columnKey: column.key, link: emptyLink(), isNew: true })}
						onRemoveColumn={() => update((current) => removeColumn(current, column.key))}
					/>
				))}
			</div>

			<BackgroundPicker
				enabled={backgrounds}
				onChange={(next) => {
					setBackgrounds(next);
					setStatus({ kind: "idle" });
				}}
			/>

			<ThemePicker
				theme={theme}
				onChange={(next) => {
					setTheme(next);
					setStatus({ kind: "idle" });
				}}
			/>

			<SearchToggle
				show={showSearch}
				onChange={(next) => {
					setShowSearch(next);
					setStatus({ kind: "idle" });
				}}
			/>

			<JsonPanel
				current={settings}
				brokenText={loaded.ok ? undefined : settingsText(initial.raw)}
				onLoad={(next) => update(() => toDraft(next))}
			/>

			<div className={clsx(styles.saveBar)}>
				<Meter
					className={clsx(styles.meter)}
					value={bytes}
					maxValue={syncItemQuotaBytes}
					valueLabel={`${(bytes / 1024).toFixed(1)} of ${syncItemQuotaBytes / 1024} KB`}
				>
					{({ percentage, valueText }) => (
						<>
							<div className={clsx(styles.meterLabels)}>
								<Label>Sync space used</Label>
								<span>{valueText}</span>
							</div>
							<div className={clsx(styles.meterTrack)}>
								<div
									className={clsx(styles.meterFill, overQuota && styles.meterOver)}
									style={{ width: `${Math.min(percentage, 100)}%` }}
								/>
							</div>
						</>
					)}
				</Meter>
				<div className={clsx(styles.saveStatus)} role="status">
					{status.kind === "info" && status.text}
					{status.kind === "error" && <span className={clsx(styles.error)}>{status.text}</span>}
					{status.kind === "idle" && dirty && "You have unsaved changes."}
				</div>
				<div className={clsx(styles.buttonRow)}>
					<Button className={clsx(styles.button, styles.quiet)} isDisabled={!dirty || saving} onPress={discard}>
						Discard changes
					</Button>
					<Button
						className={clsx(styles.button, styles.primary)}
						isDisabled={!dirty || saving}
						onPress={() => void save()}
					>
						{saving ? "Saving…" : "Save"}
					</Button>
				</div>
			</div>

			{editing && (
				<LinkDialog
					link={editing.link}
					isNew={editing.isNew}
					currentIcon={iconFor(icons, editing.link)}
					onSave={saveLink}
					onClose={() => setEditing(undefined)}
				/>
			)}
		</>
	);
}

async function loadStored(): Promise<Stored> {
	const [raw, icons, shared, hiddenBackgrounds, theme, showSearch] = await Promise.all([
		loadStoredSettings(),
		loadIcons(),
		loadSyncedIcons(),
		loadHiddenBackgrounds(),
		loadTheme(),
		loadShowSearch(),
	]);
	return { raw, icons, shared, hiddenBackgrounds, theme, showSearch };
}

export default function App() {
	const [stored] = useState(loadStored);

	return (
		<Layout bg="none">
			<main className={clsx(styles.page)}>
				<h1 className={clsx(styles.title)}>New tab settings</h1>
				<Suspense fallback={<SkeletonCard label="settings" lines={8} />}>
					<Editor stored={stored} />
				</Suspense>
			</main>
		</Layout>
	);
}
