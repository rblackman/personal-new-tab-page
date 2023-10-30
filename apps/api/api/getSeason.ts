import dayjs from "dayjs";

export default function getSeason(date: Date | null = null): number {
	const dayJsDate = dayjs(date ?? new Date());
	const year = dayJsDate.year();
	const month = dayJsDate.month();

	if (month > 5) {
		return year + 1;
	}

	return year;
}
