/**
 * The site access the options page may ask for to look up icons. wxt.config.ts puts this list in
 * the manifest's `optional_host_permissions`, and the browser refuses any request it doesn't cover,
 * so both read it from here.
 */
export const iconSitePatterns = ["https://*/*", "http://*/*"] as const;

/**
 * Whether a match pattern such as `https://www.example.com/*` falls inside one of `patterns`.
 * Handles the forms this extension uses: a scheme, a host that is `*`, `*.domain` or exact, and a
 * path that is `/*` or exact.
 */
export function isCoveredBy(origin: string, patterns: readonly string[]): boolean {
	const parsed = /^(https?):\/\/([^/]+)(\/.*)$/.exec(origin);
	if (!parsed) {
		return false;
	}
	const [, scheme, host, path] = parsed;
	return patterns.some((pattern) => {
		const allowed = /^(\*|https?):\/\/([^/]+)(\/.*)$/.exec(pattern);
		if (!allowed) {
			return false;
		}
		const [, allowedScheme, allowedHost, allowedPath] = allowed;
		const schemeOk = allowedScheme === scheme || (allowedScheme === "*" && (scheme === "http" || scheme === "https"));
		const hostOk =
			allowedHost === "*" ||
			allowedHost === host ||
			(allowedHost?.startsWith("*.") === true &&
				(host === allowedHost.slice(2) || host?.endsWith(allowedHost.slice(1)) === true));
		const pathOk = allowedPath === "/*" || allowedPath === path;
		return schemeOk && hostOk && pathOk;
	});
}
