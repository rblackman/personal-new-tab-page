import Card from "../card/card";
import styles from "./skeletonCard.module.css";

interface Props {
	/** What is loading, for screen readers. */
	label: string;
	/** Number of placeholder lines. */
	lines?: number;
}

/** A card-shaped placeholder shown while its content loads. */
export default function SkeletonCard({ label, lines = 4 }: Props) {
	const keys = Array.from({ length: lines }, (_, index) => `line-${index}`);
	return (
		<Card>
			<div className={styles.skeleton} role="status" aria-busy="true">
				<span className="visually-hidden">Loading {label}</span>
				{keys.map((key) => (
					<span key={key} className={styles.line} aria-hidden="true" />
				))}
			</div>
		</Card>
	);
}
