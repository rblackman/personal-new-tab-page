import "../../zodConfig";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../global.css";
import App from "../../pages/newTab/app";
import { type BackgroundId, loadHiddenBackgrounds, pickBackground } from "../../storage/backgrounds";
import { startTheme } from "../../storage/theme";

startTheme();

const element = document.getElementById("app");
if (!element) {
	throw new Error("Missing #app element in the page");
}

const root = createRoot(element);

// Pick before the first render, so the page never starts on a background that's switched off.
// Sync storage answers in a few milliseconds; if it fails, every background is treated as on.
loadHiddenBackgrounds()
	.catch((error: unknown): BackgroundId[] => {
		console.warn("Couldn't read which backgrounds are on", error);
		return [];
	})
	.then((hidden) => {
		root.render(
			<StrictMode>
				<App bg={pickBackground(hidden)} />
			</StrictMode>,
		);
	});
