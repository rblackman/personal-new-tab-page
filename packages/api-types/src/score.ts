import { z } from "zod";

export const scoreSchema = z.object({
	home: z.number(),
	away: z.number(),
});

type Score = z.infer<typeof scoreSchema>;

export type { Score as default };
