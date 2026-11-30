import { z } from "zod";

export const standingModifierSchema = z
	.enum(["Champion's League", "Europa League", "Europa Conference League", "Relegation"])
	.nullable();

type StandingModifier = z.infer<typeof standingModifierSchema>;

export type { StandingModifier as default };
