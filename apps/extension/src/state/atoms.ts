import { iconsKey, parseIcons } from "../storage/icons";
import { matchDataErrorKey, matchDataKey, parseMatchData, parseMatchDataError } from "../storage/matchData";
import { parseShowSearch, showSearchKey } from "../storage/search";
import { parseSettings, settingsKey } from "../storage/settings";
import { storageAtom } from "./storageAtom";

export const settingsAtom = storageAtom("sync", settingsKey, parseSettings);

/** Link icons stay on this browser profile; see storage/icons.ts. */
export const iconsAtom = storageAtom("local", iconsKey, parseIcons);

export const matchDataAtom = storageAtom("local", matchDataKey, parseMatchData);

export const matchDataErrorAtom = storageAtom("local", matchDataErrorKey, parseMatchDataError);

export const showSearchAtom = storageAtom("sync", showSearchKey, parseShowSearch);
