import { z } from "zod";

export const apiErrorSchema = z.object({
	code: z.number(),
	message: z.string(),
});

type ApiError = z.infer<typeof apiErrorSchema>;

export type { ApiError as default };
