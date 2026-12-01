import { defineConfig } from "wxt";
import { iconSitePatterns } from "./src/icons/sitePermissions";

/**
 * Locks the extension ID for unpacked installs, so stored settings survive a reinstall. It's the
 * public half of the key, not a secret. Store packages leave it out (see storeMode), because the
 * Chrome Web Store refuses an upload whose manifest has a key.
 */
const publicKey =
	"MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAhOMjYNi3qeEKZgL+1cJKlBYh1uf2tUQXBodu3WytvMuY8sHo8marMDd5LcgWJ0FaCjLq+YAKmZgrHuXEBR3OEdcXefiFz3wjX0lNlFY1P2ODkWg9KRZTc3qp3Km4IWWJOwv3IrXpG2zwPp9PdlmX5Nd8tM9KdTmqHkmhHHJHd38yk7lkN2w+EHoQmY4CZ7NpA4AwOxoEZltS/2/bpvQXMeKPbRrbinRWNswOox9Hn2pV5Os7MGXCgiWAEkUoy+gbad75niTxxiHvC6un4xP4E0JJTf8UPm6fUpn1f07ZHqaYPIk6b0RFGdyT6F3oQlZ1jxXeAQdGnZ10LGR5omwojQIDAQAB";

/**
 * Extension pages only run their own bundled scripts. WXT adds the dev server's origin to
 * script-src while `wxt dev` runs.
 */
const contentSecurityPolicy = ["script-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join(
	"; ",
);

/** The API the extension calls when the build doesn't set WXT_API_ORIGIN, and always in store packages. */
const defaultApiOrigin = "https://tottenham-api.vercel.app";

/** `wxt zip --mode store` builds the packages that go to the Chrome and Edge stores. */
const storeMode = "store";

/**
 * Reads WXT_API_ORIGIN from the environment or a .env file, so a build can point at another host
 * without a code change. WXT loads the .env files before it calls the manifest and vite functions,
 * so read it there, not at the top of this file.
 *
 * Store packages always use the default API, so a local .env.local can't leak another host into an
 * upload. Development and plain builds keep the override.
 */
function apiOrigin(mode: string): string {
	const value = process.env.WXT_API_ORIGIN?.trim();
	if (!value || mode === storeMode) {
		return defaultApiOrigin;
	}
	const url = new URL(value);
	if (url.protocol !== "https:") {
		throw new Error(`WXT_API_ORIGIN must use https, got ${value}`);
	}
	return url.origin;
}

/**
 * Reads WXT_API_KEY, the X-ApiKey value the API expects, from the environment or a .env file. It
 * stays out of the source so it can be rotated without a commit. Builds without one still work
 * against a local API, which skips the check in development, but not against production.
 */
function apiKey(): string {
	return process.env.WXT_API_KEY?.trim() ?? "";
}

// See https://wxt.dev/api/config.html
export default defineConfig({
	srcDir: "src",
	publicDir: "public",
	// Explicit imports keep files readable without knowing WXT's auto-import list.
	imports: false,
	modules: ["@wxt-dev/module-react"],
	manifest: ({ mode }) => {
		const origin = apiOrigin(mode);
		const override = process.env.WXT_API_ORIGIN?.trim();
		if (mode === storeMode && override && override !== defaultApiOrigin) {
			// Usually a local .env.local pointing at another host. Say so, so the zip isn't a surprise.
			console.info(`Store package uses ${defaultApiOrigin}. WXT_API_ORIGIN applies to other builds only.`);
		}
		if (apiKey() === "") {
			if (mode === storeMode) {
				throw new Error("Store packages need WXT_API_KEY. Set it in .env.local or the environment.");
			}
			console.warn("WXT_API_KEY isn't set, so the production API will refuse this build's requests.");
		}
		return {
			name: "Spurs New Tab Page",
			short_name: "COYS Tab",
			description:
				"Unofficial Tottenham Hotspur new tab page: league table, results, fixtures and your own links. Not affiliated with the club.",
			author: { email: "rblackman24@gmail.com" },
			...(mode === storeMode ? {} : { key: publicKey }),
			minimum_chrome_version: "130",
			// activeTab: the toolbar button's popup reads the current tab's title and address when clicked.
			// search: the new tab page's search box hands the text to the browser's default engine.
			permissions: ["activeTab", "alarms", "search", "storage"],
			// Match data and match details. Path parts don't change the install warning, which names the host.
			host_permissions: [`${origin}/api/*`],
			// Asked for one site at a time, only when the options page looks up a link's icon, and given
			// back afterward. The extension holds no site access the rest of the time.
			optional_host_permissions: [...iconSitePatterns],
			icons: {
				16: "logo-16.png",
				32: "logo-32.png",
				48: "logo-48.png",
				64: "logo-64.png",
				128: "logo-128.png",
				512: "logo-512.png",
			},
			content_security_policy: {
				extension_pages: contentSecurityPolicy,
			},
		};
	},
	vite: ({ mode }) => ({
		define: {
			// Always set, so the code gets the default when the build doesn't override it.
			"import.meta.env.WXT_API_ORIGIN": JSON.stringify(apiOrigin(mode)),
			"import.meta.env.WXT_API_KEY": JSON.stringify(apiKey()),
		},
		build: {
			// Store packages ship without source maps.
			sourcemap: false,
			// Keeps light-dark() as is, so the theme setting's color-scheme can switch it. Older targets
			// turn it into prefers-color-scheme fallbacks that an override can't reach.
			cssTarget: "chrome130",
		},
	}),
	zip: {
		exclude: ["**/*.map"],
	},
});
