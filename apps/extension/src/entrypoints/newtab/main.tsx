import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BgOptions } from "../../components/bg/bg";
import "../../global.css";
import App from "../../pages/newTab/app";

const element = document.getElementById("app");
if (!element) {
	throw new Error("Missing #app element in the page");
}

const bg = BgOptions[Math.floor(Math.random() * BgOptions.length)] ?? "clock";

createRoot(element).render(
	<StrictMode>
		<App bg={bg} />
	</StrictMode>,
);
