import { Suspense, use, useState } from "react";
import Button from "../../components/button/button";
import Layout from "../../components/layout/layout";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import { loadSettingsText, parseSettings, saveSettings, stringifySettings } from "../../storage/settings";
import styles from "./app.module.css";
import OptionInput from "./optionInput";

type Status = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

function Editor({ initialText }: { initialText: Promise<string> }) {
	const [value, setValue] = useState(use(initialText));
	const [status, setStatus] = useState<Status>({ kind: "idle" });

	async function save(): Promise<void> {
		const result = parseSettings(value);
		if (!result.ok) {
			setStatus({ kind: "error", message: result.problem });
			return;
		}
		await saveSettings(result.settings);
		setValue(stringifySettings(result.settings));
		setStatus({ kind: "saved" });
	}

	async function cancel(): Promise<void> {
		setValue(await loadSettingsText());
		setStatus({ kind: "idle" });
	}

	return (
		<>
			<OptionInput
				value={value}
				onChange={(next) => {
					setValue(next);
					setStatus({ kind: "idle" });
				}}
				invalid={status.kind === "error"}
				errorId="options-error"
			/>
			<div className={styles.message} aria-live="polite">
				{status.kind === "saved" && <p>Saved.</p>}
				{status.kind === "error" && (
					<pre id="options-error" className={styles.error}>
						{status.message}
					</pre>
				)}
			</div>
			<div className={styles.actions}>
				<Button buttonType="button" variant="teal" outline callback={() => void cancel()}>
					Cancel
				</Button>
				<Button buttonType="button" variant="teal" callback={() => void save()}>
					Save
				</Button>
			</div>
		</>
	);
}

export default function App() {
	const [initialText] = useState(loadSettingsText);

	return (
		<Layout bg="none">
			<main className={styles.optionsWrap}>
				<h1 className={styles.title}>Options</h1>
				<Suspense fallback={<SkeletonCard label="settings" lines={8} />}>
					<Editor initialText={initialText} />
				</Suspense>
			</main>
		</Layout>
	);
}
