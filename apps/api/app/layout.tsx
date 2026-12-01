import { Asul } from "next/font/google";
import type { ReactNode } from "react";
import "./global.css";

const asul = Asul({ weight: "700", subsets: ["latin"] });

export const metadata = {
	title: "Tottenham API",
	description: "Match data for the Spurs New Tab Page extension.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body className={asul.className}>{children}</body>
		</html>
	);
}
