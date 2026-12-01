import type { z } from "zod";
import type Fixture from "./fixture";
import { fixtureSchema } from "./fixture";
import { scoreSchema } from "./score";

export const resultSchema = fixtureSchema.extend({
	score: scoreSchema,
});

type Result = z.infer<typeof resultSchema>;

export type { Result as default };

export function isResult(item: Fixture | Result): item is Result {
	return "score" in item && item.score !== undefined;
}
