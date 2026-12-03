import { Suspense } from "react";
import Grid from "../../components/grid/grid";
import GridItem from "../../components/grid/gridItem";
import Layout from "../../components/layout/layout";
import SearchPlaceholder from "../../components/search/searchPlaceholder";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import type { BackgroundId } from "../../storage/backgrounds";
import styles from "./app.module.css";
import CurrentTime from "./currentTime";
import LinkColumns from "./linkColumns";
import RefreshWhenStale from "./refreshWhenStale";
import Spurs, { spursSectionId } from "./spurs";
import WebSearch from "./webSearch";

interface Props {
	bg: BackgroundId | "none";
}

export default function App({ bg }: Props) {
	return (
		<>
			<RefreshWhenStale />
			<a className="skip-link" href={`#${spursSectionId}`}>
				Skip to Tottenham
			</a>
			<Layout bg={bg}>
				{/* One row for the clock and the search box, so the search box adds no height of its own. */}
				<header className={styles.top}>
					<CurrentTime />
					{/* Holds the search box's place while sync storage answers, so the clock doesn't shift. */}
					<Suspense fallback={<SearchPlaceholder />}>
						<WebSearch />
					</Suspense>
				</header>
				<main>
					<h1 className="visually-hidden">New tab</h1>
					<Grid>
						<Suspense
							fallback={
								<>
									<GridItem location="left">
										<SkeletonCard label="links" lines={6} />
									</GridItem>
									<GridItem location="right">
										<SkeletonCard label="links" lines={6} />
									</GridItem>
								</>
							}
						>
							<LinkColumns />
						</Suspense>
						<Spurs />
					</Grid>
				</main>
			</Layout>
		</>
	);
}
