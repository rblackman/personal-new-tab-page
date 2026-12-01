import { z } from "zod";

export const statusCodeSchema = z.enum([
	"TBD",
	"NS",
	"1H",
	"HT",
	"2H",
	"ET",
	"BT",
	"P",
	"SUSP",
	"INT",
	"FT",
	"AET",
	"PEN",
	"PST",
	"CANC",
	"ABD",
	"AWD",
	"WO",
	"LIVE",
]);
export type StatusCode = z.infer<typeof statusCodeSchema>;

export const statusTextSchema = z.enum([
	"Time To Be Defined",
	"Not Started",
	"First Half, Kick Off",
	"Halftime",
	"Second Half, 2nd Half Started",
	"Extra Time",
	"Break Time",
	"Penalty In Progress",
	"Match Suspended",
	"Match Interrupted",
	"Match Finished",
	"Match Postponed",
	"Match Cancelled",
	"Match Abandoned",
	"Technical Loss",
	"WalkOver",
	"In Progress",
]);
export type StatusText = z.infer<typeof statusTextSchema>;

export const statusTypeSchema = z.enum([
	"Scheduled",
	"In Play",
	"Finished",
	"Postponed",
	"Cancelled",
	"Abandoned",
	"Not Played",
]);
export type StatusType = z.infer<typeof statusTypeSchema>;

export const statusSchema = z.object({
	code: statusCodeSchema,
	text: statusTextSchema,
	type: statusTypeSchema,
});

type Status = z.infer<typeof statusSchema>;

export type { Status as default };
