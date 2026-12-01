import clsx from "clsx";
import styles from "./options.module.css";

interface Props {
	/** A PNG data URL, or nothing to show the letter. */
	src: string | undefined;
	/** The link's name; its first letter stands in when there is no icon. */
	text: string;
	size?: "small" | "large";
}

/** The same icon, or letter, the new tab page will show. Decorative, since the name is beside it. */
export default function IconPreview({ src, text, size = "small" }: Props) {
	const className = clsx(styles.icon, size === "large" && styles.iconLarge);
	if (src) {
		return <img className={className} src={src} alt="" />;
	}
	return (
		<span className={clsx(className, styles.letter)} aria-hidden="true">
			{Array.from(text.trim())[0]?.toUpperCase() ?? ""}
		</span>
	);
}
