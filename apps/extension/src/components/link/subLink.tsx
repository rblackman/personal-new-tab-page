import type { SubLink as SubLinkType } from "../../storage/settings";
import styles from "./subLink.module.css";

export default function SubLink({ text, href }: SubLinkType) {
	return (
		<li className={styles.subMenuItem}>
			<a className={styles.a} href={href}>
				{text}
			</a>
		</li>
	);
}
