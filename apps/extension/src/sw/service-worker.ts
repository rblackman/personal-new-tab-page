/* global chrome */
import type ApiResponse from "@spurs-new-tab/api-types/apiResponse";
import type TabMessage from "../../types/tabMessage";
import Api from "../api/api";
import { saveSpursData } from "../helpers/storage";

const alarmName = "updateAlarm";
/** Never poll more often than this, even during a match. */
const minimumMinutes = 5;
/** Never wait longer than this between polls. */
const maximumMinutes = 60;
/** Wait this long after a failed poll. */
const errorRetryMinutes = 15;

function messageTabs(message: TabMessage): void {
	chrome.tabs.query({ title: "| New Tab |" }, (tabs) => {
		for (const { id } of tabs) {
			if (id !== undefined) {
				chrome.tabs.sendMessage(id, message);
			}
		}
	});
}

/** Minutes until the API expects newer data: a few during a match, up to an hour otherwise. */
function minutesUntilRefresh(data: ApiResponse): number {
	const refreshAfter = Date.parse(data.refreshAfter);
	if (Number.isNaN(refreshAfter)) {
		// An older API that doesn't say.
		return maximumMinutes;
	}

	// One extra minute so the server's cache has expired when we ask.
	const minutes = (refreshAfter - Date.now()) / 60_000 + 1;
	return Math.min(maximumMinutes, Math.max(minimumMinutes, minutes));
}

async function schedule(delayInMinutes: number): Promise<void> {
	await chrome.alarms.create(alarmName, { delayInMinutes });
}

async function updateData(): Promise<void> {
	// Keeps polling alive if the service worker stops before this finishes.
	await schedule(maximumMinutes);

	const data = await Api.fetchData();
	if (Api.isErrorResponse(data)) {
		console.error("Couldn't update match data", data);
		messageTabs({ message: "Error" });
		await schedule(errorRetryMinutes);
		return;
	}

	await saveSpursData(data);
	messageTabs({ message: "Success" });
	await schedule(minutesUntilRefresh(data));
}

chrome.alarms.onAlarm.addListener(({ name }) => {
	if (name === alarmName) {
		updateData();
	} else {
		console.error("Unknown alarm name", { name });
	}
});

chrome.runtime.onInstalled.addListener(() => {
	updateData();
});

chrome.runtime.onStartup.addListener(() => {
	updateData();
});
