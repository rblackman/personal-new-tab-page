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

// A label only: code and type are what anything branches on. API-Football doesn't keep to the long
// names it documents (a live match came back as "First Half", where the docs say "First Half, Kick
// Off"), so any string is accepted and an unexpected label can't fail the whole response.
export const statusTextSchema = z.string();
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
