import { targetIconSize } from "./candidates";

const webpDataUrlPrefix = "data:image/webp;base64,";

/** How hard the shared copy is compressed. At 64 px this keeps an icon at about 1 to 2 KB. */
const webpQuality = 0.85;

function dataUrlToBlob(dataUrl: string): Blob {
	const comma = dataUrl.indexOf(",");
	const type = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? "";
	const binary = atob(dataUrl.slice(comma + 1));
	const bytes = new Uint8Array(binary.length);
	for (let index = 0; index < binary.length; index++) {
		bytes[index] = binary.charCodeAt(index);
	}
	return new Blob([bytes], { type });
}

function toBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer);
	let binary = "";
	const chunk = 0x8000;
	for (let start = 0; start < bytes.length; start += chunk) {
		binary += String.fromCharCode(...bytes.subarray(start, start + chunk));
	}
	return btoa(binary);
}

/**
 * The copy of a stored icon that sync storage holds: the same 64 px image as a WebP data URL, about
 * a third the size of the PNG. Uses OffscreenCanvas, so it also runs in the background worker.
 * Returns undefined when the icon can't be redrawn as WebP; the icon then stays on this computer.
 */
export async function encodeForSync(dataUrl: string): Promise<string | undefined> {
	if (dataUrl.startsWith(webpDataUrlPrefix)) {
		return dataUrl;
	}
	try {
		const bitmap = await createImageBitmap(dataUrlToBlob(dataUrl));
		try {
			const canvas = new OffscreenCanvas(targetIconSize, targetIconSize);
			const context = canvas.getContext("2d");
			if (!context) {
				return undefined;
			}
			context.drawImage(bitmap, 0, 0, targetIconSize, targetIconSize);
			const blob = await canvas.convertToBlob({ type: "image/webp", quality: webpQuality });
			if (blob.type !== "image/webp") {
				return undefined;
			}
			return webpDataUrlPrefix + toBase64(await blob.arrayBuffer());
		} finally {
			bitmap.close();
		}
	} catch {
		return undefined;
	}
}
