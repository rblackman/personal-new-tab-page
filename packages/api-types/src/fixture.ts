import { z } from "zod";
import { statusSchema } from "./status";

export const teamSchema = z.object({
	id: z.number(),
	name: z.string(),
	shortName: z.string(),
	abbreviation: z.string(),
	logo: z.string(),
});
export type Team = z.infer<typeof teamSchema>;

export const competitionSchema = z.object({
	name: z.string(),
	logo: z.string(),
});
export type Competition = z.infer<typeof competitionSchema>;

export const fixtureSchema = z.object({
	/**
	 * Upstream's id for the match, used to ask for its details. Optional, so data cached before the
	 * field existed still parses; the details button only shows when it's there.
	 */
	id: z.number().int().positive().optional(),
	/** Kickoff (ISO 8601). */
	date: z.string(),
	home: teamSchema,
	away: teamSchema,
	venue: z.string(),
	competition: competitionSchema,
	status: statusSchema,
});

type Fixture = z.infer<typeof fixtureSchema>;

export type { Fixture as default };
