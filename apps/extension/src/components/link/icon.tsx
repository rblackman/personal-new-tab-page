import { useAtomValue } from "jotai";
import { iconsAtom } from "../../state/atoms";
import styles from "./icon.module.css";

export interface IconProps {
	/** Id of the link's icon in local storage. */
	icon?: string | undefined;
	/** The link's name; its first letter stands in when there is no icon. */
	text: string;
}

/** Decorative: the link's name is right beside it, so screen readers skip it. */
export default function Icon({ icon, text }: IconProps) {
	const icons = useAtomValue(iconsAtom);
	const src = icon ? icons[icon] : undefined;
	if (src) {
		return <img className={styles.icon} src={src} alt="" width={28} height={28} />;
	}
	return (
		<span className={`${styles.icon} ${styles.letter}`} aria-hidden="true">
			{Array.from(text.trim())[0]?.toUpperCase() ?? ""}
		</span>
	);
}
