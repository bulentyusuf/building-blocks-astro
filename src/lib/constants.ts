// The public origin, from `site` in astro.config.ts. Trailing slashes are
// stripped, since consumers append paths.
export const SITE_URL = import.meta.env.SITE!.replace(/\/+$/, "");

export const SITE_HOSTNAME = new URL(SITE_URL).hostname;

export const SITE_TITLE = "Be Useful.";

// Shown in the footer, search results, social previews and the feed.
export const SITE_DESCRIPTION =
  "A blog about making things with AI, plus films, games and gadgets. Published in Munich.";

// Short of the full site description, which would run past Bing's cut-off.
export const HOME_TITLE = `${SITE_TITLE} A blog about making things with AI`;

export const SITE_AUTHOR = "Bulent Yusuf";

export const SITE_REPO_URL =
  "https://github.com/bulentyusuf/building-blocks-astro";

/** Proves the site is yours on your Mastodon profile. Empty means no link. */
export const MASTODON_URL = "https://mastodon.social/@bulent";

// Must match the GraphQL limit and the Contentful validation, or a fourth
// author silently vanishes.
export const MAX_AUTHORS = 3;

// Twin of --color-brand-bg in src/styles/global.css; change both.
export const THEME_COLOR = "#FAF5F1";

// Dark-scheme twin.
export const THEME_COLOR_DARK = "#18181B";

// The site's language: page lang, dates and tag order all follow it. A fork
// writing American English sets "en-US" here and nowhere else.
export const DEFAULT_LOCALE = "en-GB";

// Open Graph uses an underscore.
export const DEFAULT_OG_LOCALE = DEFAULT_LOCALE.replace("-", "_");

// Per-post opt-in under English chrome; no fallback, so empty means untranslated.
export const GERMAN_LOCALE = "de-DE";
export const GERMAN_OG_LOCALE = "de_DE";
