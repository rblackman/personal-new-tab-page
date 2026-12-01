import "../../zodConfig";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../global.css";
import App from "../../pages/options/app";
import { startTheme } from "../../storage/theme";

startTheme();

const element = document.getElementById("app");
if (!element) {
	throw new Error("Missing #app element in the page");
}

createRoot(element).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
