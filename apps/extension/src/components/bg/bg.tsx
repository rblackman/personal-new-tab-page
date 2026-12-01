import clsx from "clsx";
import type { ReactNode } from "react";
import type { BackgroundId } from "../../storage/backgrounds";
import styles from "./bg.module.css";

const classNames: Record<BackgroundId | "none", string | undefined> = {
	og: styles.og,
	clock: styles.clock,
	dots: styles.dots,
	prism: styles.prism,
	rainbow: styles.rainbow,
	scales: styles.scales,
	cheese: styles.cheese,
	triangle: styles.triangle,
	none: styles.noBg,
};

export interface BgProps {
	bg: BackgroundId | "none";
	children: ReactNode;
}

export default function Bg({ bg, children }: BgProps) {
	return <div className={clsx(styles.bg, classNames[bg])}>{children}</div>;
}

/** A small sample of a background, for the options page. Decorative, since its name sits beside it. */
export function BgSwatch({ bg, className }: { bg: BackgroundId; className?: string }) {
	return <span className={clsx(styles.bg, styles.swatch, classNames[bg], className)} aria-hidden="true" />;
}
