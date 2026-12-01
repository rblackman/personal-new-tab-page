import { Suspense } from "react";
import type { BgOptionsType } from "../../components/bg/bg";
import Grid from "../../components/grid/grid";
import GridItem from "../../components/grid/gridItem";
import Layout from "../../components/layout/layout";
import SkeletonCard from "../../components/skeleton/skeletonCard";
import CurrentTime from "./currentTime";
import LinkColumns from "./linkColumns";
import RefreshWhenStale from "./refreshWhenStale";
import Spurs from "./spurs";

interface Props {
	bg: BgOptionsType;
}

export default function App({ bg }: Props) {
	return (
		<>
			<RefreshWhenStale />
			<CurrentTime />
			<Layout bg={bg}>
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
			</Layout>
		</>
	);
}
