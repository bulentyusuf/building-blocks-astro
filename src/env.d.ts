/** Set by the build from ALLOW_INDEXING. False unless explicitly opened. */
declare const __ALLOW_INDEXING__: boolean;
/** Set by the build from ANALYTICS_TOKEN. Empty unless set on an open build. */
declare const __ANALYTICS_TOKEN__: string;
/** Set by the build from ROUTE_CACHE. False unless explicitly turned on. */
declare const __ROUTE_CACHE__: boolean;
/** Experiment: the crimson rule from the test environment, or empty. */
declare const __BRAND_CRIMSON_CSS__: string;

// The one runtime API used directly: the Worker purging its own cache.
declare module "cloudflare:workers" {
  export const cache: {
    purge(options: { tags: string[] }): Promise<{
      success: boolean;
      errors: { code: number; message: string }[];
    }>;
  };
}
