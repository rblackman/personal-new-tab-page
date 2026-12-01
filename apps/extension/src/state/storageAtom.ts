import type { PrimitiveAtom } from "jotai";
import { atomWithLazy } from "jotai/utils";
import { browser } from "wxt/browser";

type Area = "local" | "sync";

async function read<T>(area: Area, key: string, parse: (raw: unknown) => T): Promise<T> {
	const stored = await browser.storage[area].get(key);
	return parse(stored[key]);
}

/**
 * An atom that mirrors one chrome.storage key. Its first read suspends until storage answers, so a
 * Suspense boundary shows a skeleton meanwhile. While mounted it follows storage.onChanged, so a
 * write from the background or another tab shows up without a reload.
 */
export function storageAtom<T>(area: Area, key: string, parse: (raw: unknown) => T): PrimitiveAtom<T | Promise<T>> {
	const valueAtom = atomWithLazy<T | Promise<T>>(() => read(area, key, parse));

	valueAtom.onMount = (set) => {
		function listener(changes: Record<string, { newValue?: unknown }>, areaName: string): void {
			const change = changes[key];
			if (areaName === area && change !== undefined) {
				set(parse(change.newValue));
			}
		}

		browser.storage.onChanged.addListener(listener);
		return () => {
			browser.storage.onChanged.removeListener(listener);
		};
	};

	return valueAtom;
}
