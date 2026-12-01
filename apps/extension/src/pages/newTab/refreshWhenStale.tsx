import { useEffect } from "react";
import { browser } from "wxt/browser";
import { matchDataKey, parseMatchData } from "../../storage/matchData";
import { requestRefresh } from "../../storage/messages";

/** Data older than this is refreshed when a tab opens, in case the background's alarm was missed. */
const maximumAgeMs = 60 * 60_000;
/** Allow the background's own alarm this long past `refreshAfter` before asking. */
const graceMs = 2 * 60_000;

function isStale(raw: unknown): boolean {
	const data = parseMatchData(raw);
	if (!data) {
		return true;
	}
	const now = Date.now();
	const updated = Date.parse(data.updated);
	const refreshAfter = Date.parse(data.refreshAfter);
	return now - updated > maximumAgeMs || now - refreshAfter > graceMs;
}

/** Asks the background for fresh data once, when this tab opens with missing or stale data. */
export default function RefreshWhenStale() {
	useEffect(() => {
		async function check(): Promise<void> {
			const stored = await browser.storage.local.get(matchDataKey);
			if (isStale(stored[matchDataKey])) {
				await requestRefresh();
			}
		}
		void check();
	}, []);

	return null;
}
