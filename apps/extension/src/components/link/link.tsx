import type { Link as LinkType } from "../../storage/settings";
import Icon from "./icon";
import styles from "./link.module.css";
import SubLinks from "./subLinks";

export default function Link({ href, text, icon, subLinks }: LinkType) {
	return (
		<li className={styles.link}>
			<a className={styles.a} href={href}>
				<Icon icon={icon} href={href} text={text} />
				<span className={styles.text}>{text}</span>
			</a>
			<SubLinks subLinks={subLinks} />
		</li>
	);
}
