import type { MatchEvent, MatchEventKind } from "@spurs-new-tab/api-types/matchDetails";

/** What each kind of event is called, for the timeline and for screen readers. */
export const eventLabels: Record<MatchEventKind, string> = {
	goal: "Goal",
	ownGoal: "Own goal",
	penalty: "Penalty goal",
	missedPenalty: "Missed penalty",
	yellowCard: "Yellow card",
	secondYellow: "Second yellow card",
	redCard: "Red card",
	substitution: "Substitution",
	var: "VAR",
};

/** The clock as shown on TV: 45+2'. */
export function minuteLabel({ minute, extra }: Pick<MatchEvent, "minute" | "extra">): string {
	return extra ? `${minute}+${extra}′` : `${minute}′`;
}

/** Whether an event put the ball in the net. */
export function isGoal(kind: MatchEventKind): boolean {
	return kind === "goal" || kind === "ownGoal" || kind === "penalty";
}
