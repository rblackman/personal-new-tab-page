import styles from "./optionsInput.module.css";

interface Props {
	value: string;
	onChange: (value: string) => void;
	invalid: boolean;
	/** Id of the element that describes the error, when invalid. */
	errorId: string;
}

const id = "option-input";

export default function OptionInput({ value, onChange, invalid, errorId }: Props) {
	return (
		<div className={styles.wrap}>
			<label htmlFor={id} className={styles.label}>
				Columns (JSON)
			</label>
			<textarea
				className={styles.ta}
				id={id}
				onChange={({ target }) => onChange(target.value)}
				value={value}
				spellCheck={false}
				aria-invalid={invalid}
				aria-describedby={invalid ? errorId : undefined}
			/>
		</div>
	);
}
