import type TablePosition from "./tablePosition";

type LeagueTable = {
	id: number;
	name: string;
	country: string;
	logo: string;
	flag: string;
	season: number;
	standings: TablePosition[][];
};
export default LeagueTable;
