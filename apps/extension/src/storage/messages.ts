import { browser } from "wxt/browser";
import { z } from "zod";

/** Pages ask the background to fetch now: data is missing or stale, or the user pressed retry. */
export const refreshMessageSchema = z.object({ type: z.literal("refresh") });

export async function requestRefresh(): Promise<void> {
	try {
		await browser.runtime.sendMessage({ type: "refresh" } satisfies z.infer<typeof refreshMessageSchema>);
	} catch (error) {
		// The background may be restarting; its alarm still runs.
		console.warn("Couldn't ask for fresh match data", error);
	}
}
