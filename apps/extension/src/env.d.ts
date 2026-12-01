interface ImportMetaEnv {
	/** The API's https origin, set at build time by wxt.config.ts. */
	readonly WXT_API_ORIGIN: string;
	/** The X-ApiKey value, set at build time by wxt.config.ts. Empty when the build has none. */
	readonly WXT_API_KEY: string;
}
