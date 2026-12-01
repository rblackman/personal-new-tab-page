import type { Standing } from "@spurs-new-tab/api-types/table";

type Zone = NonNullable<Standing["stats"]["standingModifier"]>;

/** What each league zone means, in the order the legend lists them. */
export const zones: readonly { zone: Zone; key: "cl" | "el" | "ecl" | "rel"; label: string }[] = [
	{ zone: "Champion's League", key: "cl", label: "Champions League" },
	{ zone: "Europa League", key: "el", label: "Europa League" },
	{ zone: "Europa Conference League", key: "ecl", label: "Conference League" },
	{ zone: "Relegation", key: "rel", label: "Relegation" },
];

export function zoneFor(modifier: Standing["stats"]["standingModifier"]) {
	return zones.find(({ zone }) => zone === modifier);
}
