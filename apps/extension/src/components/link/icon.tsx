import styles from "./icon.module.css";

export interface IconProps {
	/** Name of an icon in public/icon, without the extension. */
	icon: string;
}

export default function Icon({ icon }: IconProps) {
	// Only plain names, so a setting can't point the URL somewhere else.
	const name = /^[\w-]+$/.test(icon) ? icon : "";
	return (
		<span
			className={styles.icon}
			aria-hidden="true"
			style={name ? { backgroundImage: `url(/icon/${name}.png)` } : undefined}
		/>
	);
}
