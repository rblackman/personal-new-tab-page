/** @type {import('next').NextConfig} */
const nextConfig = {
	// Shared workspace package that ships TypeScript source.
	transpilePackages: ["@spurs-new-tab/api-types"],
	// Linting runs through Biome at the repo root, not ESLint during `next build`.
	eslint: {
		ignoreDuringBuilds: true,
	},
};

export default nextConfig;
