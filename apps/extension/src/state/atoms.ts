import { matchDataErrorKey, matchDataKey, parseMatchData, parseMatchDataError } from "../storage/matchData";
import { parseSettings, settingsKey } from "../storage/settings";
import { storageAtom } from "./storageAtom";

export const settingsAtom = storageAtom("sync", settingsKey, parseSettings);

export const matchDataAtom = storageAtom("local", matchDataKey, parseMatchData);

export const matchDataErrorAtom = storageAtom("local", matchDataErrorKey, parseMatchDataError);
