import clsx from "clsx";
import { type FormEvent, useState } from "react";
import {
	Button,
	Dialog,
	FieldError,
	FileTrigger,
	Form,
	Heading,
	Input,
	Label,
	Modal,
	ModalOverlay,
	TextField,
} from "react-aria-components";
import { normalizeIcon } from "../../icons/normalizeIcon";
import { type DraftLink, emptySubLink, hrefProblem } from "./editorState";
import IconPreview from "./iconPreview";
import styles from "./options.module.css";
import { describeFinder, useIconFinder } from "./useIconFinder";

/** What happens to the link's icon when the dialog is saved. */
export type IconChange = { kind: "keep" } | { kind: "set"; dataUrl: string } | { kind: "remove" };

export interface LinkDialogProps {
	link: DraftLink;
	isNew: boolean;
	/** The icon this browser holds for the link now, if any. */
	currentIcon: string | undefined;
	onSave: (link: DraftLink, icon: IconChange) => void;
	onClose: () => void;
}

const acceptedIconTypes = [
	"image/png",
	"image/jpeg",
	"image/webp",
	"image/gif",
	"image/svg+xml",
	"image/x-icon",
	"image/vnd.microsoft.icon",
];

function validateHref(value: string): string | undefined {
	return hrefProblem(value);
}

function validateName(value: string): string | undefined {
	return value.trim() ? undefined : "Enter a name.";
}

export default function LinkDialog({ link, isNew, currentIcon, onSave, onClose }: LinkDialogProps) {
	const [draft, setDraft] = useState(link);
	const [icon, setIcon] = useState<IconChange>({ kind: "keep" });
	const [uploadMessage, setUploadMessage] = useState("");
	const finder = useIconFinder((_key, dataUrl) => {
		setIcon({ kind: "set", dataUrl });
	});

	const shownIcon = icon.kind === "set" ? icon.dataUrl : icon.kind === "remove" ? undefined : currentIcon;
	const hrefReady = hrefProblem(draft.href) === undefined;
	const finderMessage = describeFinder(finder.state, 1);
	const busy = finder.state.kind === "working";

	function submit(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault();
		onSave(draft, icon);
	}

	async function upload(files: FileList | null): Promise<void> {
		const file = files?.[0];
		if (!file) {
			return;
		}
		finder.reset();
		try {
			setIcon({ kind: "set", dataUrl: await normalizeIcon(file) });
			setUploadMessage(`Using ${file.name}.`);
		} catch (error) {
			setUploadMessage(error instanceof Error ? error.message : "That file couldn't be used.");
		}
	}

	return (
		<ModalOverlay
			className={clsx(styles.overlay)}
			isOpen
			isDismissable
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
		>
			<Modal className={clsx(styles.modal)}>
				<Dialog className={clsx(styles.dialog)}>
					<Form onSubmit={submit} className={clsx(styles.form)}>
						<Heading slot="title" className={clsx(styles.dialogTitle)}>
							{isNew ? "Add a link" : `Edit ${link.text}`}
						</Heading>

						<TextField
							className={clsx(styles.field)}
							value={draft.text}
							onChange={(text) => setDraft({ ...draft, text })}
							validate={validateName}
							isRequired
							autoFocus
						>
							<Label className={clsx(styles.label)}>Name</Label>
							<Input className={clsx(styles.input)} />
							<FieldError className={clsx(styles.fieldError)} />
						</TextField>

						<TextField
							className={clsx(styles.field)}
							type="url"
							value={draft.href}
							onChange={(href) => setDraft({ ...draft, href })}
							validate={validateHref}
							isRequired
						>
							<Label className={clsx(styles.label)}>Address</Label>
							<Input className={clsx(styles.input)} placeholder="https://" />
							<FieldError className={clsx(styles.fieldError)} />
						</TextField>

						<fieldset className={clsx(styles.fieldset)}>
							<legend className={clsx(styles.label)}>Icon</legend>
							<div className={clsx(styles.iconRow)}>
								<IconPreview src={shownIcon} text={draft.text} size="large" />
								<div className={clsx(styles.buttonRow)}>
									<Button
										className={clsx(styles.button)}
										isDisabled={!hrefReady || busy}
										onPress={() => {
											setUploadMessage("");
											finder.find([{ key: draft.key, href: draft.href }]);
										}}
									>
										Find on the site
									</Button>
									<FileTrigger acceptedFileTypes={acceptedIconTypes} onSelect={(files) => void upload(files)}>
										<Button className={clsx(styles.button)} isDisabled={busy}>
											Upload…
										</Button>
									</FileTrigger>
									{shownIcon && (
										<Button
											className={clsx(styles.button, styles.quiet)}
											isDisabled={busy}
											onPress={() => {
												finder.reset();
												setUploadMessage("");
												setIcon({ kind: "remove" });
											}}
										>
											Remove icon
										</Button>
									)}
									{finder.state.kind === "needsAccess" && (
										<Button className={clsx(styles.button)} onPress={finder.allowMore}>
											Allow access
										</Button>
									)}
								</div>
							</div>
							<p className={clsx(styles.hint)} role="status">
								{finderMessage || uploadMessage || "Found icons are fetched once and kept on this browser."}
							</p>
						</fieldset>

						<fieldset className={clsx(styles.fieldset)}>
							<legend className={clsx(styles.label)}>Sub-links</legend>
							{draft.subLinks.length === 0 && <p className={clsx(styles.hint)}>Small links shown beside this one.</p>}
							<ul className={clsx(styles.subLinks)}>
								{draft.subLinks.map((subLink, index) => (
									<li key={subLink.key} className={clsx(styles.subLink)}>
										<TextField
											className={clsx(styles.field)}
											value={subLink.text}
											onChange={(text) =>
												setDraft({ ...draft, subLinks: draft.subLinks.with(index, { ...subLink, text }) })
											}
											validate={validateName}
											isRequired
										>
											<Label className={clsx(styles.label)}>Sub-link {index + 1} name</Label>
											<Input className={clsx(styles.input)} />
											<FieldError className={clsx(styles.fieldError)} />
										</TextField>
										<TextField
											className={clsx(styles.field)}
											type="url"
											value={subLink.href}
											onChange={(href) =>
												setDraft({ ...draft, subLinks: draft.subLinks.with(index, { ...subLink, href }) })
											}
											validate={validateHref}
											isRequired
										>
											<Label className={clsx(styles.label)}>Sub-link {index + 1} address</Label>
											<Input className={clsx(styles.input)} placeholder="https://" />
											<FieldError className={clsx(styles.fieldError)} />
										</TextField>
										<Button
											className={clsx(styles.button, styles.quiet)}
											aria-label={`Remove sub-link ${index + 1}${subLink.text ? `, ${subLink.text}` : ""}`}
											onPress={() => setDraft({ ...draft, subLinks: draft.subLinks.toSpliced(index, 1) })}
										>
											Remove
										</Button>
									</li>
								))}
							</ul>
							<Button
								className={clsx(styles.button, styles.quiet)}
								onPress={() => setDraft({ ...draft, subLinks: [...draft.subLinks, emptySubLink()] })}
							>
								Add a sub-link
							</Button>
						</fieldset>

						<div className={clsx(styles.dialogActions)}>
							<Button className={clsx(styles.button, styles.quiet)} onPress={onClose}>
								Cancel
							</Button>
							<Button className={clsx(styles.button, styles.primary)} type="submit" isDisabled={busy}>
								{isNew ? "Add link" : "Done"}
							</Button>
						</div>
					</Form>
				</Dialog>
			</Modal>
		</ModalOverlay>
	);
}
