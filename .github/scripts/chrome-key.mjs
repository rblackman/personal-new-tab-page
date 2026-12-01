// Loads the Chrome Web Store service account key from CHROME_SERVICE_ACCOUNT_PRIVATE_KEY and prints it
// as a PEM key. It accepts the forms the key tends to get pasted in: the bare key, the key with "\n"
// escapes, the quoted value copied out of the JSON file, or the whole JSON file.
//
// With --check it prints nothing on success, also checks CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL, and on
// failure says what's wrong with the key without printing any of it.
import { createPrivateKey } from "node:crypto";

const fix = "jq -r .private_key key.json | gh secret set CHROME_SERVICE_ACCOUNT_PRIVATE_KEY";

/** @param {string} raw */
function normalize(raw) {
	let key = raw.trim();
	if (key.startsWith("{")) {
		try {
			const parsed = JSON.parse(key);
			key = typeof parsed.private_key === "string" ? parsed.private_key : "";
		} catch {
			// Not valid JSON: leave it for the checks below to describe.
		}
	}
	key = key
		.replace(/^"?private_key"?\s*:\s*/, "")
		.replace(/,$/, "")
		.trim();
	if (key.length > 1 && key.startsWith('"') && key.endsWith('"')) {
		try {
			key = JSON.parse(key);
		} catch {
			key = key.slice(1, -1);
		}
	}
	return key.replaceAll("\\n", "\n").replaceAll("\r", "").trim();
}

/** @param {string} key */
function loads(key) {
	try {
		createPrivateKey(key);
		return true;
	} catch {
		return false;
	}
}

const key = normalize(process.env.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY ?? "");

if (!process.argv.includes("--check")) {
	process.stdout.write(key);
	process.exit(0);
}

let failed = false;
if (!loads(key)) {
	failed = true;
	// Fixed wording only: nothing derived from the key, not even its length, reaches the log.
	let reason = "has its BEGIN and END lines but still doesn't load, so part of it is missing or changed";
	if (key === "") {
		reason = "is empty";
	} else if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(key)) {
		reason = "has no BEGIN PRIVATE KEY line";
	} else if (!/-----END [A-Z ]*PRIVATE KEY-----/.test(key)) {
		reason = "has no END PRIVATE KEY line, so it was probably cut off";
	}
	console.log(`::error::CHROME_SERVICE_ACCOUNT_PRIVATE_KEY ${reason}. Set it again from the JSON file: ${fix}`);
}

const email = (process.env.CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL ?? "").trim();
if (!email.endsWith(".iam.gserviceaccount.com")) {
	failed = true;
	console.log(
		"::error::CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL isn't a service account address: use client_email " +
			"from the same JSON file, which ends in .iam.gserviceaccount.com.",
	);
}

process.exit(failed ? 1 : 0);
