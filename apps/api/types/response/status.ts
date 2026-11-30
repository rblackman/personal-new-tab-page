import type { StatusCode, StatusText, StatusType } from "@t/thirdParty/status";

type Status = {
	code: StatusCode;
	text: StatusText;
	type: StatusType;
};
export default Status;
