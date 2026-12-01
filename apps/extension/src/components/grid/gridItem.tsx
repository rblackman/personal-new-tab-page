import clsx from "clsx";
import type { ReactNode } from "react";
import styles from "./grid.module.css";

export interface GridItemProps {
	location: "left" | "right" | "bottom";
	children: ReactNode;
}

export default function Layout({ location, children }: GridItemProps) {
	const classes = clsx(
		location === "left" && styles.left,
		location === "right" && styles.right,
		location === "bottom" && styles.bottom,
	);

	return <div className={classes}>{children}</div>;
}
