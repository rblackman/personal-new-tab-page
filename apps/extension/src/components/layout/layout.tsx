import type { ReactNode } from "react";
import type { BackgroundId } from "../../storage/backgrounds";
import Bg from "../bg/bg";
import styles from "./layout.module.css";

export interface LayoutProps {
	children: ReactNode;
	bg: BackgroundId | "none";
}

export default function Layout({ children, bg }: LayoutProps) {
	return (
		<Bg bg={bg}>
			<div className={styles.container}>{children}</div>
		</Bg>
	);
}
