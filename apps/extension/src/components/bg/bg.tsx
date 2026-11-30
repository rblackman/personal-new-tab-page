import clsx from "clsx";
import type { ReactNode } from "react";
import styles from "./bg.module.css";

export type BgOptionsType = "clock" | "dots" | "og" | "prism" | "scales" | "cheese";

export const BgOptions: BgOptionsType[] = ["clock", "dots", "og", "prism", "scales", "cheese"];

export interface BgProps {
	bg: BgOptionsType | "none";
	children: ReactNode;
}

export default function Bg({ bg, children }: BgProps) {
	const classes = clsx(
		styles.bg,
		bg === "clock" && styles.clock,
		bg === "dots" && styles.dots,
		bg === "og" && styles.og,
		bg === "prism" && styles.prism,
		bg === "scales" && styles.scales,
		bg === "cheese" && styles.cheese,
		bg === "none" && styles.noBg,
	);

	return <div className={classes}>{children}</div>;
}
