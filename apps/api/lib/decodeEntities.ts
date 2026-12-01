// Kept free of imports so `node --test` can run it directly.

const named: Readonly<Record<string, string>> = {
	amp: "&",
	apos: "'",
	quot: '"',
	lt: "<",
	gt: ">",
	nbsp: " ",
};

function decodeOnce(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (entity: string, body: string) => {
		if (body[0] === "#") {
			const hex = body[1] === "x" || body[1] === "X";
			const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
			return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
		}
		return named[body.toLowerCase()] ?? entity;
	});
}

/**
 * Upstream sends some names HTML-escaped, such as "L. O&apos;Nien", and now and then escaped twice
 * ("O&amp;apos;Nien"). React escapes text itself, so decode them to plain text. Decodes until
 * nothing changes, a few rounds at most, and leaves anything that isn't a known entity alone.
 */
export default function decodeEntities(text: string): string {
	let current = text;
	for (let round = 0; round < 3; round += 1) {
		const next = decodeOnce(current);
		if (next === current) {
			return next;
		}
		current = next;
	}
	return current;
}

/** decodeEntities for a value that may be missing. */
export function decodeName(text: string | null): string | null {
	return text === null ? null : decodeEntities(text);
}
