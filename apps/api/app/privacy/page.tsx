import type { Metadata } from "next";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
	title: "Privacy policy | Spurs New Tab Page",
	description: "What the Spurs New Tab Page browser extension stores, what it sends, and what it doesn't collect.",
};

/** Linked from the Chrome Web Store and Edge Add-ons listings. Keep it in step with what the extension does. */
export default function Privacy() {
	return (
		<main className={styles.policy}>
			<h1>Privacy policy</h1>
			<p className={styles.updated}>Spurs New Tab Page browser extension. Last updated December 1, 2026.</p>

			<p>
				Spurs New Tab Page is an unofficial new tab page for Tottenham Hotspur fans. It isn't affiliated with or
				endorsed by the club. It doesn't collect, sell or share personal data, and it has no accounts, ads, analytics or
				tracking.
			</p>

			<h2>What stays in your browser</h2>
			<ul>
				<li>
					Your links, theme and background choices are saved in your browser's synced storage. If you turn on sync in
					Chrome or Edge, your browser's own sync service copies them between your devices. They never reach the
					extension's developer.
				</li>
				<li>Link icons and the latest match data are saved in your browser's local storage on this device.</li>
				<li>Removing the extension deletes all of it.</li>
			</ul>

			<h2>What the extension sends</h2>
			<ul>
				<li>
					It asks this site's API for Tottenham's fixtures, results, league table and match details. The request carries
					nothing about you or your browsing. Like any web server, the hosting provider records routine request details
					such as IP address and time in its logs. Those logs aren't used to identify or track anyone.
				</li>
				<li>
					When you ask the options page to find an icon for one of your links, the extension asks your permission for
					that one site, reads the site's page and icon files directly from it, and gives the permission back when it's
					done. That site sees an ordinary request from your browser. Nothing is sent anywhere else.
				</li>
			</ul>

			<h2>Where the match data comes from</h2>
			<p>
				This site gets match data from a third-party football data service and passes it on. The service only sees
				requests from this site, never from your browser.
			</p>

			<h2>Changes and questions</h2>
			<p>
				If this policy changes, the date at the top changes with it. For questions, please use the contact details on
				the extension's store listing.
			</p>
		</main>
	);
}
