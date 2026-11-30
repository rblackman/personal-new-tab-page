import type { StatusCode, StatusText, StatusType } from "@spurs-new-tab/api-types/status";

export type { StatusCode, StatusText, StatusType };

interface StatusTypeMapType {
	[key: string]: StatusType;
}

export const StatusTypeMap: StatusTypeMapType = {
	TBD: "Scheduled",
	NS: "Scheduled",
	"1H": "In Play",
	HT: "In Play",
	"2H": "In Play",
	ET: "In Play",
	BT: "In Play",
	P: "In Play",
	SUSP: "In Play",
	INT: "In Play",
	FT: "Finished",
	AET: "Finished",
	PEN: "Finished",
	PST: "Postponed",
	CANC: "Cancelled",
	ABD: "Abandoned",
	AWD: "Not Played",
	WO: "Not Played",
	LIVE: "In Play",
};

type Status = {
	elapsed: number | null;
	long: StatusText;
	short: StatusCode;
};

// Type-only export, so Node can strip it when tests load this file.
export type { Status as default };
