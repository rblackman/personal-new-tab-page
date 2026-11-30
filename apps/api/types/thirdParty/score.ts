export type ScorePeriod = {
	home: number | null;
	away: number | null;
};

type Score = {
	extratime: ScorePeriod;
	fulltime: ScorePeriod;
	halftime: ScorePeriod;
	penalty: ScorePeriod;
};

export default Score;
