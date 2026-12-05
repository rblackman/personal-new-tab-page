import { useEffect, useRef, useState } from "react";
import { accessPatterns, patternHosts } from "../../icons/candidates";
import { findIcon, NeedsAccessError, releaseAccess, requestAccess } from "../../icons/findIcon";

export interface IconTarget {
	key: string;
	href: string;
}

export type FinderState =
	| { kind: "idle" }
	| { kind: "working"; done: number; total: number }
	/** Icons are on other sites; the next click asks for those. */
	| { kind: "needsAccess"; origins: string[]; targets: IconTarget[]; found: number }
	| { kind: "done"; found: number; failed: string[] }
	| { kind: "refused" }
	/** Site access couldn't be asked for at all; `message` says why and what to do. */
	| { kind: "failed"; message: string };

/**
 * Looks up link icons on their sites. Site access is asked for in the click that starts a lookup,
 * kept while lookups that may need it are still possible, and given back once the page closes or
 * the lookup is finished. Each icon found is handed to `onFound` as a PNG data URL, with the link's key and address.
 */
export function useIconFinder(onFound: (found: { key: string; href: string; dataUrl: string }) => void) {
	const [state, setState] = useState<FinderState>({ kind: "idle" });
	const granted = useRef(new Set<string>());

	useEffect(() => {
		const origins = granted.current;
		function giveBack(): void {
			void releaseAccess([...origins]);
			origins.clear();
		}
		window.addEventListener("pagehide", giveBack);
		return () => {
			window.removeEventListener("pagehide", giveBack);
			giveBack();
		};
	}, []);

	async function run(targets: IconTarget[], origins: string[], foundBefore: number): Promise<void> {
		// The permission request has to start before anything is awaited, or the browser drops it.
		const request = requestAccess(origins);
		let newlyGranted: string[] | null;
		try {
			newlyGranted = await request;
		} catch (error) {
			const message = error instanceof Error ? error.message : "Site access couldn't be asked for.";
			setState({ kind: "failed", message });
			return;
		}
		if (newlyGranted === null) {
			setState({ kind: "refused" });
			return;
		}
		for (const origin of newlyGranted) {
			granted.current.add(origin);
		}

		let found = foundBefore;
		const failed: string[] = [];
		const blocked = new Set<string>();
		const retry: IconTarget[] = [];
		for (const [index, target] of targets.entries()) {
			setState({ kind: "working", done: index, total: targets.length });
			try {
				onFound({ key: target.key, href: target.href, dataUrl: await findIcon(target.href) });
				found += 1;
			} catch (error) {
				if (error instanceof NeedsAccessError) {
					for (const origin of error.origins) {
						blocked.add(origin);
					}
					retry.push(target);
				} else {
					failed.push(new URL(target.href).hostname);
				}
			}
		}

		if (blocked.size > 0) {
			setState({ kind: "needsAccess", origins: [...blocked], targets: retry, found });
			return;
		}
		void releaseAccess([...granted.current]);
		granted.current.clear();
		setState({ kind: "done", found, failed });
	}

	return {
		state,
		/** Call straight from a press handler. */
		find(targets: IconTarget[]): void {
			if (targets.length === 0) {
				setState({ kind: "done", found: 0, failed: [] });
				return;
			}
			void run(targets, [...new Set(targets.flatMap((target) => accessPatterns(target.href)))], 0);
		},
		/** Call straight from a press handler, after a lookup stopped at "needsAccess". */
		allowMore(): void {
			if (state.kind === "needsAccess") {
				void run(state.targets, state.origins, state.found);
			}
		},
		reset(): void {
			setState({ kind: "idle" });
		},
	};
}

/** A sentence about how a lookup went, for a live region. */
export function describeFinder(state: FinderState, total: number): string {
	switch (state.kind) {
		case "idle":
			return "";
		case "working":
			return total > 1 ? `Looking up icons, ${state.done} of ${state.total} done.` : "Looking up the icon.";
		case "needsAccess": {
			const hosts = patternHosts(state.origins).join(", ");
			return `Some icons are kept on ${hosts}. Allow access to fetch them.`;
		}
		case "refused":
			return "Site access wasn't allowed, so no icons were fetched. You can upload one instead.";
		case "failed":
			return state.message;
		case "done": {
			if (state.found === 0 && state.failed.length === 0) {
				return "Every link already has an icon.";
			}
			const found = state.found === 1 ? "Found 1 icon." : `Found ${state.found} icons.`;
			const failed =
				state.failed.length > 0
					? ` No usable icon on ${state.failed.join(", ")}. Sites behind a sign-in page can't be read, so upload one for those.`
					: "";
			return `${found}${failed}`;
		}
	}
}
