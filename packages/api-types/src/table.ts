import { z } from "zod";
import { standingModifierSchema } from "./standingModifier";

export const teamInfoSchema = z.object({
	id: z.number(),
	logo: z.string(),
	name: z.string(),
	shortName: z.string(),
	abbreviation: z.string(),
});
export type TeamInfo = z.infer<typeof teamInfoSchema>;

export const tableStatsSchema = z.object({
	currentPosition: z.number(),
	goalDifference: z.number(),
	goalsFor: z.number(),
	goalsAgainst: z.number(),
	points: z.number(),
	form: z.string(),
	win: z.number(),
	draw: z.number(),
	loss: z.number(),
	gamesPlayed: z.number(),
	standingModifier: standingModifierSchema,
});
export type TableStats = z.infer<typeof tableStatsSchema>;

export const standingSchema = z.object({
	team: teamInfoSchema,
	stats: tableStatsSchema,
});
export type Standing = z.infer<typeof standingSchema>;

export const tableSchema = z.object({
	stats: tableStatsSchema,
	fullTable: z.array(standingSchema),
	abbreviatedTable: z.array(standingSchema),
});

type Table = z.infer<typeof tableSchema>;

export type { Table as default };
