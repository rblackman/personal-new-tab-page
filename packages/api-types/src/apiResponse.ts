import { z } from "zod";
import { formSchema } from "./form";
import { resultSchema } from "./result";
import { tableSchema } from "./table";
import { upcomingSchema } from "./upcoming";

export const apiResponseSchema = z.object({
	/** When the oldest part of this data was fetched from upstream (ISO 8601). */
	timestamp: z.string(),
	/** When newer data may be available; clients should not poll before this (ISO 8601). */
	refreshAfter: z.string(),
	form: z.array(formSchema),
	previousMatches: z.array(resultSchema),
	upcomingMatches: z.array(upcomingSchema),
	table: tableSchema,
});

type ApiResponse = z.infer<typeof apiResponseSchema>;

export type { ApiResponse as default };
