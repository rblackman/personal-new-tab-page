import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";

const element = document.getElementById("app");
if (!element) {
	throw new Error("Missing #app element in the page template");
}
const root = createRoot(element);

root.render(
	<StrictMode>
		<App />
	</StrictMode>,
);
