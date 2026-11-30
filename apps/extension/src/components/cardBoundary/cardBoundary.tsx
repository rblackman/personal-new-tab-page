import { type ReactNode, Suspense } from "react";
import { requestRefresh } from "../../storage/messages";
import Button from "../button/button";
import Card from "../card/card";
import ErrorBoundary from "../errorBoundary";
import SkeletonCard from "../skeleton/skeletonCard";
import styles from "./cardBoundary.module.css";

interface Props {
	/** What the card shows, for the loading and error messages. */
	label: string;
	children: ReactNode;
	/** Placeholder lines while loading. */
	lines?: number;
}

/** Each card loads and fails on its own: a skeleton while it waits, a retry button if it breaks. */
export default function CardBoundary({ label, children, lines }: Props) {
	return (
		<ErrorBoundary
			fallback={(reset) => (
				<Card>
					<div className={styles.error} role="alert">
						<p>Couldn&apos;t show the {label}.</p>
						<Button
							buttonType="button"
							variant="teal"
							outline
							callback={() => {
								void requestRefresh();
								reset();
							}}
						>
							Try again
						</Button>
					</div>
				</Card>
			)}
		>
			<Suspense fallback={<SkeletonCard label={label} {...(lines === undefined ? {} : { lines })} />}>
				{children}
			</Suspense>
		</ErrorBoundary>
	);
}
