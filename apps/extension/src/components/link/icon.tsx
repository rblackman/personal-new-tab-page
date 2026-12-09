import { useAtomValue } from "jotai";
import { iconFor } from "../../icons/iconIds";
import { iconsAtom } from "../../state/atoms";
import styles from "./icon.module.css";

export interface IconProps {
	/** The link's address; this browser's icon for it is shown (see icons/iconIds.ts). */
	href: string;
	/** The link's name; its first letter stands in when there is no icon. */
	text: string;
}

/** Decorative: the link's name is right beside it, so screen readers skip it. */
export default function Icon({ href, text }: IconProps) {
	const icons = useAtomValue(iconsAtom);
	const src = iconFor(icons, { href });
	if (src) {
		return <img className={styles.icon} src={src} alt="" width={28} height={28} />;
	}
	return (
		<span className={`${styles.icon} ${styles.letter}`} aria-hidden="true">
			{Array.from(text.trim())[0]?.toUpperCase() ?? ""}
		</span>
	);
}
