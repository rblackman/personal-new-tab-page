/** @type {import('next').NextConfig} */
const nextConfig = {
	// Linting runs through Biome at the repo root, not ESLint during `next build`.
	eslint: {
		ignoreDuringBuilds: true,
	},
};

export default nextConfig;
