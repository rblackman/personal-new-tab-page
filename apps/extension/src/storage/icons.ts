import { browser } from "wxt/browser";
import { z } from "zod";

/**
 * Link icons, keyed by the id a link's `icon` holds. They live in local storage because sync
 * storage caps each item at 8 KB, so they stay on this browser profile. Each one is a 64 px PNG
 * data URL made by icons/normalizeIcon.ts, whether found on the site or uploaded.
 */
export const iconsKey = "linkIcons";

const iconDataUrlSchema = z.string().startsWith("data:image/png;base64,");
export const iconsSchema = z.record(z.string(), iconDataUrlSchema);
export type Icons = z.infer<typeof iconsSchema>;

/** Anything stored that isn't a valid map of PNG data URLs reads as no icons. */
export function parseIcons(raw: unknown): Icons {
	const parsed = iconsSchema.safeParse(raw ?? {});
	return parsed.success ? parsed.data : {};
}

export async function loadIcons(): Promise<Icons> {
	const stored = await browser.storage.local.get(iconsKey);
	return parseIcons(stored[iconsKey]);
}

/** Replaces every stored icon, so icons no link uses any more are dropped. */
export async function saveIcons(icons: Icons): Promise<void> {
	await browser.storage.local.set({ [iconsKey]: icons });
}

/** A short random id; settings sync is size-capped, so it stays small. */
export function newIconId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(4));
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
