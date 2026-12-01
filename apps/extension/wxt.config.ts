import { defineConfig } from "wxt";

/**
 * Locks the extension ID for unpacked installs, so stored settings survive a reinstall. It's the
 * public half of the key, not a secret. The stores assign their own ID and refuse a package that
 * has a key, so store builds (WXT_STORE_BUILD=true) leave it out.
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

/** The API the extension calls when the build doesn't set WXT_API_ORIGIN. */
const defaultApiOrigin = "https://tottenham-api.vercel.app";

/**
 * Reads WXT_API_ORIGIN from the environment or a .env file, so a build can point at another host
 * without a code change. WXT loads the .env files before it calls the manifest and vite functions,
 * so read it there, not at the top of this file.
 */
function apiOrigin(): string {
	const value = process.env.WXT_API_ORIGIN?.trim();
	if (!value) {
		return defaultApiOrigin;
	}
	const url = new URL(value);
	if (url.protocol !== "https:") {
		throw new Error(`WXT_API_ORIGIN must use https, got ${value}`);
	}
	return url.origin;
}

/** True for packages headed to the Chrome Web Store or Edge Add-ons. Set by the publish workflow. */
function isStoreBuild(): boolean {
	return process.env.WXT_STORE_BUILD === "true";
}

// See https://wxt.dev/api/config.html
export default defineConfig({
	srcDir: "src",
	publicDir: "public",
	// Explicit imports keep files readable without knowing WXT's auto-import list.
	imports: false,
	modules: ["@wxt-dev/module-react"],
	manifest: () => ({
		name: "Spurs New Tab Page",
		short_name: "COYS Tab",
		description:
			"Personalizable new tab page for Tottenham fans. Keep track of the league results and fixtures. Add links to your most visited sites.",
		author: { email: "rblackman24@gmail.com" },
		...(isStoreBuild() ? {} : { key: publicKey }),
		minimum_chrome_version: "130",
		permissions: ["alarms", "storage"],
		host_permissions: [`${apiOrigin()}/api/fixtures`],
		icons: {
			32: "logo-32.png",
			64: "logo-64.png",
			128: "logo-128.png",
			512: "logo-512.png",
		},
		content_security_policy: {
			extension_pages: contentSecurityPolicy,
		},
	}),
	vite: () => ({
		define: {
			// Always set, so the code gets the default when the build doesn't override it.
			"import.meta.env.WXT_API_ORIGIN": JSON.stringify(apiOrigin()),
		},
		build: {
			// Store packages ship without source maps.
			sourcemap: false,
		},
	}),
	zip: {
		exclude: ["**/*.map"],
	},
});
