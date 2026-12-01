import type Result from "@spurs-new-tab/api-types/result";
import { isResult } from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import dayjs from "dayjs";
import { Suspense, use, useEffect, useId, useRef, useState } from "react";
import { forgetMatchDetails, matchDetails } from "../../api/matchDetails";
import ErrorBoundary from "../errorBoundary";
import styles from "./matchDialog.module.css";
import PreviewView from "./previewView";
import ResultView from "./resultView";

interface Props {
	fixture: Result | Upcoming;
	/** The match's id upstream; the card only offers details when it has one. */
	id: number;
	open: boolean;
	onClose: () => void;
}

function title(fixture: Result | Upcoming): string {
	const { home, away } = fixture;
	if (isResult(fixture)) {
		return `${home.shortName} ${fixture.score.home}–${fixture.score.away} ${away.shortName}`;
	}
	return `${home.shortName} vs ${away.shortName}`;
}

function Body({ fixture, id }: { fixture: Result | Upcoming; id: number }) {
	const details = use(matchDetails(id));
	return details.kind === "result" ? (
		<ResultView details={details} fixture={fixture} />
	) : (
		<PreviewView details={details} fixture={fixture} />
	);
}

function Loading() {
	return (
		<div className={styles.loading} role="status">
			<span className="visually-hidden">Loading match details</span>
			<span className={styles.line} aria-hidden="true" />
			<span className={styles.line} aria-hidden="true" />
			<span className={styles.line} aria-hidden="true" />
			<span className={styles.line} aria-hidden="true" />
		</div>
	);
}

function Details({ fixture, id }: { fixture: Result | Upcoming; id: number }) {
	// A new key gives the boundary a fresh start after "Try again".
	const [attempt, setAttempt] = useState(0);
	const retry = () => {
		forgetMatchDetails(id);
		setAttempt((count) => count + 1);
	};

	return (
		<ErrorBoundary
			key={attempt}
			fallback={() => (
				<div className={styles.error} role="alert">
					<p>Couldn't load the match details. Check your connection, then try again.</p>
					<button type="button" className={styles.retry} onClick={retry}>
						Try again
					</button>
				</div>
			)}
		>
			<Suspense fallback={<Loading />}>
				<Body fixture={fixture} id={id} />
			</Suspense>
		</ErrorBoundary>
	);
}

/**
 * A modal dialog with one match's details. It uses the native <dialog>, which keeps focus inside,
 * closes on Escape and gives focus back to the button that opened it.
 */
export default function MatchDialog({ fixture, id, open, onClose }: Props) {
	const ref = useRef<HTMLDialogElement>(null);
	const titleId = useId();

	useEffect(() => {
		const dialog = ref.current;
		if (!dialog) {
			return;
		}
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	const close = () => {
		ref.current?.close();
	};

	return (
		// The backdrop is part of the dialog element, so a click that lands on the dialog itself and
		// not its content closes it. Escape is handled by the browser.
		// biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a modal dialog.
		<dialog
			ref={ref}
			className={styles.dialog}
			aria-labelledby={titleId}
			onClose={onClose}
			onClick={(event) => {
				if (event.target === event.currentTarget) {
					close();
				}
			}}
		>
			<header className={styles.header}>
				<div>
					<h2 id={titleId} className={styles.title}>
						{title(fixture)}
					</h2>
					<p className={styles.subtitle}>
						{fixture.competition.name}, {dayjs(fixture.date).format("dddd, MMMM D")}, {fixture.venue}
					</p>
				</div>
				<button type="button" className={styles.close} onClick={close}>
					<span aria-hidden="true">{"×"}</span>
					<span className="visually-hidden">Close</span>
				</button>
			</header>
			<div className={styles.body}>{open && <Details fixture={fixture} id={id} />}</div>
		</dialog>
	);
}
