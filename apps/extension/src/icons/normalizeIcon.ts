import { targetIconSize } from "./candidates";

/** Larger files are refused before decoding; no real icon comes near this. */
export const maxIconBytes = 2 * 1024 * 1024;

/** Some SVGs declare no size and decode as 0 x 0; draw those at this size before scaling. */
const fallbackSvgSize = 256;

/**
 * Decodes any image the browser can (PNG, JPEG, WebP, ICO, SVG...) and redraws it as a square
 * 64 px PNG data URL, centered and scaled to fit. Redrawing strips anything but pixels, so what
 * is stored is always a small, plain PNG. Throws when the file isn't an image the browser can read.
 */
export async function normalizeIcon(blob: Blob): Promise<string> {
	if (blob.size > maxIconBytes) {
		throw new Error("That image is larger than 2 MB.");
	}

	const objectUrl = URL.createObjectURL(blob);
	try {
		const image = new Image();
		image.src = objectUrl;
		try {
			await image.decode();
		} catch {
			throw new Error("That file isn't an image this browser can read.");
		}

		const width = image.naturalWidth || fallbackSvgSize;
		const height = image.naturalHeight || fallbackSvgSize;
		const size = targetIconSize;
		const scale = Math.min(size / width, size / height);
		const drawWidth = width * scale;
		const drawHeight = height * scale;

		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;
		const context = canvas.getContext("2d");
		if (!context) {
			throw new Error("This browser couldn't draw the icon.");
		}
		context.imageSmoothingEnabled = true;
		context.imageSmoothingQuality = "high";
		context.drawImage(image, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
		return canvas.toDataURL("image/png");
	} finally {
		URL.revokeObjectURL(objectUrl);
	}
}
