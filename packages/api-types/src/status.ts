export type StatusCode =
	| "TBD"
	| "NS"
	| "1H"
	| "HT"
	| "2H"
	| "ET"
	| "BT"
	| "P"
	| "SUSP"
	| "INT"
	| "FT"
	| "AET"
	| "PEN"
	| "PST"
	| "CANC"
	| "ABD"
	| "AWD"
	| "WO"
	| "LIVE";
export type StatusText =
	| "Time To Be Defined"
	| "Not Started"
	| "First Half, Kick Off"
	| "Halftime"
	| "Second Half, 2nd Half Started"
	| "Extra Time"
	| "Break Time"
	| "Penalty In Progress"
	| "Match Suspended"
	| "Match Interrupted"
	| "Match Finished"
	| "Match Postponed"
	| "Match Cancelled"
	| "Match Abandoned"
	| "Technical Loss"
	| "WalkOver"
	| "In Progress";

export type StatusType = "Scheduled" | "In Play" | "Finished" | "Postponed" | "Cancelled" | "Abandoned" | "Not Played";

type Status = {
	code: StatusCode;
	text: StatusText;
	type: StatusType;
};
export default Status;
