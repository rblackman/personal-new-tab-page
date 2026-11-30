import clsx from "clsx";
import type { ReactNode } from "react";
import styles from "./button.module.css";

interface ButtonProps {
	children: ReactNode;
	outline?: boolean;
	variant?: "default" | "red" | "blue" | "green" | "teal";
	buttonType: "button" | "submit" | "reset";
	callback?: () => void;
	disabled?: boolean;
}

export default function Button({
	children,
	outline = false,
	variant = "default",
	buttonType,
	callback,
	disabled = false,
}: ButtonProps) {
	const classes = clsx(styles.button, styles[variant], outline && styles.outline);

	return (
		<button type={buttonType} className={classes} onClick={callback} disabled={disabled}>
			{children}
		</button>
	);
}
