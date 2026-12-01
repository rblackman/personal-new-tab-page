import clsx from "clsx";
import { Checkbox, CheckboxGroup, Label, Text } from "react-aria-components";
import { BgSwatch } from "../../components/bg/bg";
import { type BackgroundId, backgroundIds, backgroundNames } from "../../storage/backgrounds";
import styles from "./options.module.css";

interface Props {
	enabled: BackgroundId[];
	onChange: (enabled: BackgroundId[]) => void;
}

function isBackgroundId(value: string): value is BackgroundId {
	return (backgroundIds as readonly string[]).includes(value);
}

/** Which backgrounds a new tab may pick from. Each new tab picks one of those that are on. */
export default function BackgroundPicker({ enabled, onChange }: Props) {
	return (
		<CheckboxGroup
			className={clsx(styles.backgrounds)}
			value={enabled}
			onChange={(values) => onChange(backgroundIds.filter((id) => values.filter(isBackgroundId).includes(id)))}
		>
			<Label className={clsx(styles.sectionTitle)}>Backgrounds</Label>
			<Text slot="description" className={clsx(styles.hint)}>
				Each new tab picks one of the backgrounds that are on. With none on, new tabs are plain white.
			</Text>
			<div className={clsx(styles.swatches)}>
				{backgroundIds.map((id) => (
					<Checkbox key={id} value={id} className={clsx(styles.swatchOption)}>
						{({ isSelected }) => (
							<>
								<BgSwatch bg={id} className={clsx(styles.swatch, !isSelected && styles.swatchOff)} />
								<span className={clsx(styles.swatchLabel)}>
									<span className={clsx(styles.checkBox)} aria-hidden="true">
										{isSelected && (
											<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
												<path d="M3 8.5l3.5 3.5L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
											</svg>
										)}
									</span>
									{backgroundNames[id]}
								</span>
							</>
						)}
					</Checkbox>
				))}
			</div>
		</CheckboxGroup>
	);
}
