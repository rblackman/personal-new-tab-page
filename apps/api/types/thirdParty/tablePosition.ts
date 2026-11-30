export type TablePositionTeam = {
	id: number;
	name: string;
	logo: string;
};

export type TablePositionGoals = {
	for: number;
	against: number;
};

export type TablePositionGrouping = {
	played: number;
	win: number;
	draw: number;
	lose: number;
	goals: TablePositionGoals;
};

type TablePosition = {
	rank: number;
	team: TablePositionTeam;
	points: number;
	goalsDiff: number;
	group: string;
	form: string;
	status: string;
	description: string | null;
	all: TablePositionGrouping;
	home: TablePositionGrouping;
	away: TablePositionGrouping;
	update: string;
};

export default TablePosition;
