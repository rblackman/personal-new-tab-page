import clsx from "clsx";
import { useState } from "react";
import { Button, Disclosure, DisclosurePanel, Heading, Label, TextArea, TextField } from "react-aria-components";
import { formatSettings, parseSettings, type Settings } from "../../storage/settings";
import styles from "./options.module.css";

interface Props {
	/** The settings as the form has them now. */
	current: Settings;
	/** Stored text that couldn't be read; the panel opens with it so it can be fixed. */
	brokenText: string | undefined;
	onLoad: (settings: Settings) => void;
}

/** A way to copy the settings out as JSON and to paste a backup back in. */
export default function JsonPanel({ current, brokenText, onLoad }: Props) {
	const [isExpanded, setExpanded] = useState(brokenText !== undefined);
	const [text, setText] = useState(brokenText ?? "");
	const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | undefined>(undefined);

	function load(): void {
		const result = parseSettings(text);
		if (!result.ok) {
			setMessage({ kind: "error", text: result.problem });
			return;
		}
		onLoad(result.settings);
		setMessage({ kind: "ok", text: "Loaded into the form. Save to keep it." });
	}

	async function copy(): Promise<void> {
		try {
			await navigator.clipboard.writeText(formatSettings(current));
			setMessage({ kind: "ok", text: "Copied the settings as JSON." });
		} catch {
			setText(formatSettings(current));
			setMessage({ kind: "ok", text: "Couldn't reach the clipboard, so the JSON is in the box to copy." });
		}
	}

	return (
		<Disclosure className={clsx(styles.disclosure)} isExpanded={isExpanded} onExpandedChange={setExpanded}>
			<Heading level={2} className={clsx(styles.disclosureHeading)}>
				<Button slot="trigger" className={clsx(styles.disclosureTrigger)}>
					<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
						<path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" />
					</svg>
					Back up or restore as JSON
				</Button>
			</Heading>
			<DisclosurePanel className={clsx(styles.disclosurePanel)}>
				<p className={clsx(styles.hint)}>
					Icons aren't part of the JSON, since they stay on this browser. Links that point to an icon this browser
					doesn't have show their first letter.
				</p>
				<Button className={clsx(styles.button)} onPress={() => void copy()}>
					Copy the settings as JSON
				</Button>
				<TextField
					className={clsx(styles.field)}
					value={text}
					onChange={(value) => {
						setText(value);
						setMessage(undefined);
					}}
					isInvalid={message?.kind === "error"}
				>
					<Label className={clsx(styles.label)}>JSON to load</Label>
					<TextArea className={clsx(styles.input, styles.json)} spellCheck={false} rows={10} />
				</TextField>
				<Button className={clsx(styles.button)} isDisabled={!text.trim()} onPress={load}>
					Load into the form
				</Button>
				<div role="status" className={clsx(styles.statusLine)}>
					{message && <pre className={clsx(message.kind === "error" ? styles.error : styles.hint)}>{message.text}</pre>}
				</div>
			</DisclosurePanel>
		</Disclosure>
	);
}
