import clsx from "clsx";
import { Label, Radio, RadioGroup, Text } from "react-aria-components";
import { type Theme, themeNames, themes } from "../../storage/theme";
import styles from "./options.module.css";

interface Props {
	theme: Theme;
	onChange: (theme: Theme) => void;
}

function isTheme(value: string): value is Theme {
	return (themes as readonly string[]).includes(value);
}

/** Light, dark, or whatever the system uses. This page shows the choice straight away. */
export default function ThemePicker({ theme, onChange }: Props) {
	return (
		<RadioGroup
			className={clsx(styles.themes)}
			value={theme}
			orientation="horizontal"
			onChange={(value) => {
				if (isTheme(value)) {
					onChange(value);
				}
			}}
		>
			<Label className={clsx(styles.sectionTitle)}>Theme</Label>
			<Text slot="description" className={clsx(styles.hint)}>
				Match system follows your device&apos;s light or dark setting.
			</Text>
			<div className={clsx(styles.themeOptions)}>
				{themes.map((id) => (
					<Radio key={id} value={id} className={clsx(styles.themeOption)}>
						<span className={clsx(styles.radioDot)} aria-hidden="true" />
						{themeNames[id]}
					</Radio>
				))}
			</div>
		</RadioGroup>
	);
}
