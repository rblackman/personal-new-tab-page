import { useAtomValue } from "jotai";
import { iconFor } from "../../icons/iconIds";
import { iconsAtom } from "../../state/atoms";
import styles from "./icon.module.css";

export interface IconProps {
	/** Id of the link's icon in local storage. */
	icon?: string | undefined;
	/** The link's address; an icon stored for it stands in when the id isn't on this browser. */
	href: string;
	/** The link's name; its first letter stands in when there is no icon. */
	text: string;
}

/** Decorative: the link's name is right beside it, so screen readers skip it. */
export default function Icon({ icon, href, text }: IconProps) {
	const icons = useAtomValue(iconsAtom);
	const src = iconFor(icons, { href, icon });
	if (src) {
		return <img className={styles.icon} src={src} alt="" width={28} height={28} />;
	}
	return (
		<span className={`${styles.icon} ${styles.letter}`} aria-hidden="true">
			{Array.from(text.trim())[0]?.toUpperCase() ?? ""}
		</span>
	);
}
