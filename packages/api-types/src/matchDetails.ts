import { z } from "zod";
import { resultSchema } from "./result";

/** Which team in the match a row belongs to. */
export const sideSchema = z.enum(["home", "away"]);
export type Side = z.infer<typeof sideSchema>;

export const matchEventKindSchema = z.enum([
	"goal",
	"ownGoal",
	"penalty",
	"missedPenalty",
	"yellowCard",
	"secondYellow",
	"redCard",
	"substitution",
	"var",
]);
export type MatchEventKind = z.infer<typeof matchEventKindSchema>;

export const matchEventSchema = z.object({
	/** The minute shown on the clock; stoppage time is in `extra`. */
	minute: z.number().int(),
	extra: z.number().int().nullable(),
	side: sideSchema,
	kind: matchEventKindSchema,
	/** The scorer, the booked player, or for a substitution the player who went off. */
	player: z.string().nullable(),
	/** The assist, or for a substitution the player who came on. */
	other: z.string().nullable(),
	/** Upstream's wording, such as "Goal cancelled" for a VAR decision. */
	detail: z.string(),
});
export type MatchEvent = z.infer<typeof matchEventSchema>;

export const matchStatSchema = z.object({
	label: z.string(),
	/** The values as shown, such as "61%" or "1.84". */
	home: z.string(),
	away: z.string(),
	/** The home team's share of the two values, 0 to 1, for a comparison bar. */
	homeShare: z.number().min(0).max(1),
});
export type MatchStat = z.infer<typeof matchStatSchema>;

export const lineupPlayerSchema = z.object({
	number: z.number().int().nullable(),
	name: z.string(),
	/** G, D, M or F. */
	position: z.string().nullable(),
	/** Upstream's match rating, such as 7.3. */
	rating: z.number().nullable(),
	captain: z.boolean(),
});
export type LineupPlayer = z.infer<typeof lineupPlayerSchema>;

export const lineupSchema = z.object({
	formation: z.string().nullable(),
	coach: z.string().nullable(),
	startXI: z.array(lineupPlayerSchema),
	substitutes: z.array(lineupPlayerSchema),
});
export type Lineup = z.infer<typeof lineupSchema>;

export const injurySchema = z.object({
	side: sideSchema,
	player: z.string(),
	/** Out for the match, or a doubt. */
	status: z.enum(["out", "doubtful"]),
	reason: z.string().nullable(),
});
export type Injury = z.infer<typeof injurySchema>;

const freshness = {
	/** When upstream returned this data (ISO 8601). */
	timestamp: z.string(),
	/** When newer data may be available (ISO 8601). */
	refreshAfter: z.string(),
};

/** A match that has kicked off: what happened in it. */
export const resultDetailsSchema = z.object({
	kind: z.literal("result"),
	id: z.number().int(),
	referee: z.string().nullable(),
	events: z.array(matchEventSchema),
	stats: z.array(matchStatSchema),
	lineups: z.object({
		home: lineupSchema.nullable(),
		away: lineupSchema.nullable(),
	}),
	...freshness,
});
export type ResultDetails = z.infer<typeof resultDetailsSchema>;

/** A match still to come: how the two teams have done against each other, and who's missing. */
export const previewDetailsSchema = z.object({
	kind: z.literal("preview"),
	id: z.number().int(),
	referee: z.string().nullable(),
	/** The last meetings, newest first. */
	headToHead: z.array(resultSchema),
	injuries: z.array(injurySchema),
	...freshness,
});
export type PreviewDetails = z.infer<typeof previewDetailsSchema>;

export const matchDetailsSchema = z.discriminatedUnion("kind", [resultDetailsSchema, previewDetailsSchema]);

type MatchDetails = z.infer<typeof matchDetailsSchema>;

export type { MatchDetails as default };
