import "../zodConfig";
import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { fetchMatchData } from "../api/api";
import { badgeBackground, badgeForeground, kickoffBadge, toolbarTitle } from "../helpers/toolbarBadge";
import { migrateIconIds } from "../storage/icons";
import { matchDataKey, parseMatchData, saveMatchData, saveMatchDataError } from "../storage/matchData";
import { refreshMessageSchema } from "../storage/messages";
import { loadSettingsText, parseSettings, settingsKey } from "../storage/settings";

const alarmName = "updateAlarm";
/** Never poll more often than this, even during a match. */
const minimumMinutes = 5;
/** Never wait longer than this between polls. */
const maximumMinutes = 60;
/** Wait this long after a failed poll. */
const errorRetryMinutes = 15;
/** A page's request to refresh is ignored when the last attempt was this recent. */
const requestCooldownMs = 60_000;

/** Minutes until the API expects newer data: a few during a match, up to an hour otherwise. */
function minutesUntilRefresh(data: ApiResponse): number {
	const refreshAfter = Date.parse(data.refreshAfter);
	if (Number.isNaN(refreshAfter)) {
		return maximumMinutes;
	}

	// One extra minute so the server's cache has expired when we ask.
	const minutes = (refreshAfter - Date.now()) / 60_000 + 1;
	return Math.min(maximumMinutes, Math.max(minimumMinutes, minutes));
}

async function schedule(delayInMinutes: number): Promise<void> {
	await browser.alarms.create(alarmName, { delayInMinutes });
}

let inFlight: Promise<void> | null = null;
let lastAttempt = 0;

async function update(): Promise<void> {
	lastAttempt = Date.now();
	// Keeps polling alive if the service worker stops before this finishes.
	await schedule(maximumMinutes);

	const result = await fetchMatchData();
	if (!result.ok) {
		await saveMatchDataError(result.message);
		await schedule(errorRetryMinutes);
		return;
	}

	await saveMatchData(result.data);
	await schedule(minutesUntilRefresh(result.data));
}

/**
 * Shows the next kickoff on the toolbar button, from the stored data, so a failed update keeps the
 * last good one. Runs after every update, at least hourly, which also moves "Sat" to the time on
 * the day itself.
 */
async function refreshBadge(): Promise<void> {
	try {
		const stored = await browser.storage.local.get(matchDataKey);
		const data = parseMatchData(stored[matchDataKey]);
		const badge = data ? kickoffBadge(data.upcomingMatches, new Date()) : undefined;
		await browser.action.setBadgeBackgroundColor({ color: badgeBackground });
		await browser.action.setBadgeTextColor({ color: badgeForeground });
		await browser.action.setBadgeText({ text: badge?.text ?? "" });
		await browser.action.setTitle({ title: badge ? `${toolbarTitle}\n\n${badge.title}` : toolbarTitle });
	} catch (error) {
		console.warn("Couldn't update the toolbar badge", error);
	}
}

/** One update at a time; pages see the result through storage.onChanged. */
function updateData(): Promise<void> {
	inFlight ??= update()
		.finally(refreshBadge)
		.finally(() => {
			inFlight = null;
		});
	return inFlight;
}

/** Makes sure an alarm exists after a browser restart or an update that cleared it. */
async function ensureScheduled(): Promise<void> {
	const alarm = await browser.alarms.get(alarmName);
	const stored = await browser.storage.local.get(matchDataKey);
	if (!alarm || stored[matchDataKey] === undefined) {
		await updateData();
	}
}

/**
 * Gives icons saved under the old random ids the id their link's address gives, so they stay put
 * when settings from another browser arrive with that id. Local only; settings aren't rewritten.
 */
async function keepIcons(settingsText?: unknown): Promise<void> {
	try {
		const settings = parseSettings(settingsText ?? (await loadSettingsText()));
		if (settings.ok) {
			await migrateIconIds(settings.settings);
		}
	} catch (error) {
		console.warn("Couldn't move link icons to their new ids", error);
	}
}

// A classic worker bundles everything into background.js, so Chrome has no imports to fetch
// when it registers the worker. The module build failed to register in Edge with status 10.
export default defineBackground({
	main() {
		browser.alarms.onAlarm.addListener(({ name }) => {
			if (name === alarmName) {
				void updateData();
			}
		});

		browser.runtime.onInstalled.addListener(() => {
			void keepIcons();
			void updateData();
		});

		browser.runtime.onStartup.addListener(() => {
			void keepIcons();
			void refreshBadge();
			void ensureScheduled();
		});

		// Settings from another browser, or an older version of this extension there, may swap the ids
		// the links use. The settings they replace still say which icon belongs to which address.
		browser.storage.onChanged.addListener((changes, area) => {
			const change = changes[settingsKey];
			if (area === "sync" && change?.oldValue !== undefined) {
				void keepIcons(change.oldValue);
			}
		});

		browser.runtime.onMessage.addListener((message, sender) => {
			// Only this extension's own pages may ask.
			if (sender.id !== browser.runtime.id || !refreshMessageSchema.safeParse(message).success) {
				return;
			}
			if (Date.now() - lastAttempt < requestCooldownMs) {
				return;
			}
			void updateData();
		});
	},
});
