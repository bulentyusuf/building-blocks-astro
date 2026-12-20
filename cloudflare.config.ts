import { bindings, defineConfig } from "cf/config";

// The Worker's runtime configuration, read by the adapter at build and by
// `cf deploy`. Workers Builds keeps its own commands in the dashboard.
export default defineConfig({
  worker: {
    name: "building-blocks-astro",
    compatibilityDate: "2026-11-01",
    // node:crypto and node:async_hooks on the on-demand routes.
    compatibilityFlags: ["nodejs_compat"],
    // Wraps the adapter's handler, so every response carries the headers.
    entrypoint: "./src/worker.ts",
    // The site lives on its own domain, so the workers.dev copy is off;
    // branch previews stay on.
    workersDev: false,
    previewUrls: true,
    // A preview link carries the preview secret in its query, so no log or
    // trace keeps a query string.
    observability: { enabled: true, redactQueryString: true },
    // Names only. Locally and at build these are read from .dev.vars, .env or
    // the environment, and nothing else in the environment is passed through.
    env: {
      CONTENTFUL_SPACE_ID: bindings.secret(),
      CONTENTFUL_ACCESS_TOKEN: bindings.secret(),
      CONTENTFUL_PREVIEW_ACCESS_TOKEN: bindings.secret(),
      CONTENTFUL_PREVIEW_SECRET: bindings.secret(),
      CONTENTFUL_WEBHOOK_SECRET: bindings.secret(),
    },
  },
});
