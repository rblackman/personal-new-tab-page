import type Fixture from "@spurs-new-tab/api-types/fixture";

/**
 * The toolbar button opens the quick-add popup, and its badge shows when Spurs next kick off. The
 * popup page's <title> is the same, since WXT puts it in the manifest as the button's title before
 * the first badge is set.
 */
export const toolbarTitle = "Add this page to your new tab links";

/** Navy and white, like the logo. */
export const badgeBackground = "#132257";
export const badgeForeground = "#ffffff";

export interface KickoffBadge {
	/** A few characters for the badge: the time today, the weekday this week, or the date. */
	text: string;
	/** The whole fixture, for the button's tooltip. */
	title: string;
}

const dayMs = 24 * 60 * 60 * 1000;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const longWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** Kicked off neither yet nor never: still to be played, with or without a set time. */
function stillToPlay(fixture: Fixture): boolean {
	return fixture.status.code === "NS" || fixture.status.code === "TBD";
}

/** The first fixture still to be played that kicks off after now, in kickoff order. */
export function nextKickoff(fixtures: readonly Fixture[], now: Date): Fixture | undefined {
	return fixtures
		.filter((fixture) => stillToPlay(fixture) && Date.parse(fixture.date) > now.getTime())
		.toSorted((a, b) => Date.parse(a.date) - Date.parse(b.date))[0];
}

/** Whole days from now's date to the kickoff's, by the local calendar. */
function daysAway(kickoff: Date, now: Date): number {
	const kickoffDay = new Date(kickoff.getFullYear(), kickoff.getMonth(), kickoff.getDate());
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	// Rounded, so a daylight saving change in between still counts as whole days.
	return Math.round((kickoffDay.getTime() - today.getTime()) / dayMs);
}

/** "3PM" on the hour, "7:45" otherwise. The badge only has room for about four characters. */
function shortTime(date: Date): string {
	const hours = date.getHours() % 12 === 0 ? 12 : date.getHours() % 12;
	if (date.getMinutes() === 0) {
		return `${hours}${date.getHours() >= 12 ? "PM" : "AM"}`;
	}
	return `${hours}:${date.getMinutes().toString().padStart(2, "0")}`;
}

function clockTime(date: Date): string {
	const hours = date.getHours() % 12 === 0 ? 12 : date.getHours() % 12;
	const minutes = date.getMinutes().toString().padStart(2, "0");
	return `${hours}:${minutes} ${date.getHours() >= 12 ? "PM" : "AM"}`;
}

export function badgeText(kickoff: Date, now: Date, timeKnown: boolean): string {
	const days = daysAway(kickoff, now);
	if (days === 0) {
		return timeKnown ? shortTime(kickoff) : "TBD";
	}
	if (days < 7) {
		return weekdays[kickoff.getDay()] ?? "";
	}
	return `${kickoff.getMonth() + 1}/${kickoff.getDate()}`;
}

export function badgeTitle(fixture: Fixture, kickoff: Date, now: Date): string {
	const teams = `${fixture.home.shortName} v ${fixture.away.shortName}`;
	const days = daysAway(kickoff, now);
	let day: string;
	if (days === 0) {
		day = "Today";
	} else if (days === 1) {
		day = "Tomorrow";
	} else {
		day = `${longWeekdays[kickoff.getDay()]} ${months[kickoff.getMonth()]} ${kickoff.getDate()}`;
	}
	const time = fixture.status.code === "TBD" ? "time to be confirmed" : clockTime(kickoff);
	return `Next: ${teams}, ${fixture.competition.name}\n${day}, ${time}`;
}

/** The badge for the next kickoff, or undefined when no match is coming up. */
export function kickoffBadge(fixtures: readonly Fixture[], now: Date): KickoffBadge | undefined {
	const fixture = nextKickoff(fixtures, now);
	if (!fixture) {
		return undefined;
	}
	const kickoff = new Date(fixture.date);
	return {
		text: badgeText(kickoff, now, fixture.status.code !== "TBD"),
		title: badgeTitle(fixture, kickoff, now),
	};
}
