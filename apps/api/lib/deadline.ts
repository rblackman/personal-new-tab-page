import { AsyncLocalStorage } from "node:async_hooks";

/**
 * A time budget for one request, so upstream calls and lease waits made one after another still
 * leave time inside the function's 10 second limit to save stale data and its backoff.
 */
const budget = new AsyncLocalStorage<number>();

/**
 * Upstream calls and lease waits must finish within this much of a request, leaving the rest of the
 * function's 10 second limit to save data or a backoff and send the response.
 */
export const requestBudgetMs = 7_000;

/** Runs `work` with a deadline `ms` from now. Calls outside one have no deadline. */
export function withDeadline<T>(ms: number, work: () => Promise<T>): Promise<T> {
	return budget.run(Date.now() + ms, work);
}

/** The time left before the current deadline, or `fallbackMs` when there is none, whichever is less. */
export function timeLeft(fallbackMs: number, now = Date.now()): number {
	const deadline = budget.getStore();
	if (deadline === undefined) {
		return fallbackMs;
	}
	return Math.max(0, Math.min(fallbackMs, deadline - now));
}
