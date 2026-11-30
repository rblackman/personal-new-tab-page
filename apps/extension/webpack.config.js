const path = require("node:path");
const CopyPlugin = require("copy-webpack-plugin");
const HtmlWebpackPlugin = require("html-webpack-plugin");

// Mode comes from the CLI (`webpack --mode production`), so store builds are minified
// and ship without inline source maps.
module.exports = (_env, argv) => {
	const mode = argv.mode ?? "development";
	const isProd = mode === "production";

	return {
		entry: {
			index: "./src/pages/newTab/index.tsx",
			options: "./src/pages/options/index.tsx",
			sw: "./src/sw/service-worker.ts",
		},
		mode,
		// The bundle loads from disk inside the extension, so web bundle size hints don't apply.
		performance: { hints: false },
		devtool: isProd ? "source-map" : "inline-source-map",
		devServer: {
			static: {
				directory: path.join(__dirname, "public"),
			},
			compress: true,
			port: 9000,
		},
		module: {
			rules: [
				{
					test: /\.tsx?$/,
					use: [
						{
							loader: "ts-loader",
							options: {
								compilerOptions: { noEmit: false },
							},
						},
					],
					exclude: /node_modules/,
				},
				{
					test: /\.css$/,
					exclude: /node_modules/,
					use: [
						"style-loader",
						{
							loader: "css-loader",
							options: {
								importLoaders: 1,
								modules: true,
								url: false,
							},
						},
					],
				},
			],
		},
		plugins: [
			new CopyPlugin({
				patterns: [
					{
						from: "public/**/*",
						to: "./",
						globOptions: {
							dot: true,
							gitignore: true,
							ignore: [],
						},
					},
					{
						from: "manifest.json",
						to: "./",
					},
				],
			}),
			new HtmlWebpackPlugin({
				inject: true,
				filename: "index.html",
				minify: isProd,
				chunks: ["index"],
				template: "src/template.html",
			}),
			new HtmlWebpackPlugin({
				inject: true,
				filename: "options.html",
				minify: isProd,
				chunks: ["options"],
				template: "src/template.html",
			}),
		],
		resolve: {
			extensions: [".tsx", ".ts", ".js", ".css"],
		},
		output: {
			path: path.join(__dirname, "dist"),
			filename: "[name].js",
			clean: true,
		},
	};
};
