import type Result from "@spurs-new-tab/api-types/result";
import type Upcoming from "@spurs-new-tab/api-types/upcoming";
import { type Atom, atom } from "jotai";
import { matchDataErrorKey, matchDataKey, parseMatchData, parseMatchDataError } from "../storage/matchData";
import { parseSettings, settingsKey } from "../storage/settings";
import { storageAtom } from "./storageAtom";

export const settingsAtom = storageAtom("sync", settingsKey, parseSettings);

export const matchDataAtom = storageAtom("local", matchDataKey, parseMatchData);

export const matchDataErrorAtom = storageAtom("local", matchDataErrorKey, parseMatchDataError);

/**
 * Derives from a storage atom without going async once storage has answered, so an update from
 * the background re-renders in place instead of flashing the skeleton again.
 */
function derive<T, U>(source: Atom<T | Promise<T>>, select: (value: T) => U): Atom<U | Promise<U>> {
	return atom((get) => {
		const value = get(source);
		return value instanceof Promise ? value.then(select) : select(value);
	});
}

export const lastResultAtom = derive(matchDataAtom, (data): Result | null => data?.previousMatches[0] ?? null);

export const nextFixturesAtom = derive(matchDataAtom, (data): Upcoming[] => data?.upcomingMatches.slice(0, 2) ?? []);
