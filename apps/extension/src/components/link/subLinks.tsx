import type { SubLink } from "../../storage/settings";
import SubMenuItem from "./subLink";
import styles from "./subLinks.module.css";

export interface SubLinksProps {
	subLinks?: SubLink[] | undefined;
}

export default function SubLinks({ subLinks }: SubLinksProps) {
	if (!subLinks) {
		return null;
	}

	return (
		<ul className={styles.subMenu}>
			{subLinks.map(({ text, href }) => (
				<SubMenuItem key={text} text={text} href={href} />
			))}
		</ul>
	);
}
