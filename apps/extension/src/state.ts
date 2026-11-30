import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import type Fixture from "@spurs-new-tab/api-types/fixture";
import type Result from "@spurs-new-tab/api-types/result";
import type { Standing } from "@spurs-new-tab/api-types/table";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import { atom, selector, selectorFamily } from "recoil";
import type LinkListType from "../types/linkListType";
import type { BgOptionsType } from "./components/bg/bg";
import highlightTeam from "./consts/highlightTeam";

export const ApiDataState = atom<ApiResponse | null>({
	key: "ApiDataState",
	default: null,
});

export const LastUpdatedState = atom<string | null>({
	key: "LastUpdatedState",
	default: null,
});

export const ApiErrorState = atom<string | null>({
	key: "ApiErrorState",
	default: null,
});

export const BackgroundState = atom<BgOptionsType>({
	key: "BackgroundState",
	default: "clock",
});

export const OptionsState = atom<LinkListType[] | null>({
	key: "OptionsState",
	default: null,
});

export const HasErrorSelector = selector<boolean>({
	key: "HasError",
	get: ({ get }) => {
		const data = get(ApiDataState);
		const error = get(ApiErrorState);
		return !data && !!error;
	},
});

export const LastNFixtureSelectorFamily = selectorFamily<Result[], number>({
	key: "LastNFixtureSelectorFamily",
	get:
		(n) =>
		({ get }) => {
			const data = get(ApiDataState);
			if (!data) {
				return [];
			}
			return data.previousMatches.slice(0, n);
		},
});

export const NextNFixtureSelector = selectorFamily<Upcoming[], number>({
	key: "LastNFixtureSelectorFamily",
	get:
		(n) =>
		({ get }) => {
			const data = get(ApiDataState);
			if (!data) {
				return [];
			}
			return data.upcomingMatches.slice(0, n);
		},
});

export const RelevantStandingsForTeamSelectorFamily = selectorFamily<Standing[], number>({
	key: "RelevantStandingsForTeamSelectorFamily",
	get:
		(opponentId) =>
		({ get }) => {
			const apiDataState = get(ApiDataState);
			const standings = apiDataState?.table?.fullTable;

			if (!standings) {
				return [];
			}
			const standing = standings.filter(({ team: { id } }) => id === highlightTeam)[0];
			const opponentStanding = standings.filter(({ team: { id } }) => id === opponentId)[0];

			if (!standing || !opponentStanding) {
				return [];
			}

			const above = standing.stats.currentPosition < opponentStanding.stats.currentPosition;
			return above ? [standing, opponentStanding] : [opponentStanding, standing];
		},
});

export const OpponentFromFixtureSelector = selectorFamily<number, Fixture>({
	key: "RelevantStandingsForTeamSelectorFamily",
	get:
		({ home: { id: homeId }, away: { id: awayId } }) =>
		() => {
			return homeId === highlightTeam ? awayId : homeId;
		},
});
