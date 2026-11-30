import clsx from "clsx";
import styles from "./form.module.css";

interface Props {
	leagueForm: string;
}

function FormItem({ form }: { form: string }) {
	const classes = clsx(
		form === "W" && styles.win,
		form === "D" && styles.draw,
		form === "L" && styles.loss,
		styles.form,
	);

	return <span className={classes}>{form}</span>;
}

export default function Form({ leagueForm }: Props) {
	const form = leagueForm
		.split("")
		.map((form, i) => ({ form, key: `${form}-${i}` }))
		.reverse();

	return (
		<div className={styles.formWrap}>
			{form.map(({ form, key }) => (
				<FormItem form={form} key={key} />
			))}
		</div>
	);
}
