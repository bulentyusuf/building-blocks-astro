// Experiment: one design token, the light-scheme crimson, read from a test
// Contentful environment once per build. Any failure keeps the CSS value.
export const TOKENS_ENVIRONMENT = "design-tokens-test";

const HEX = /^#[0-9a-f]{6}$/i;

const QUERY = `query {
  designTokenCollection(where: { name: "brand-crimson" }, limit: 1) {
    items { value }
  }
}`;

/** The token's hex value, or null when it cannot be read or is not a colour. */
export async function fetchBrandCrimson(
  spaceId: string | undefined,
  token: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (!spaceId || !token) return null;
  try {
    const response = await fetcher(
      `https://graphql.contentful.com/content/v1/spaces/${spaceId.trim()}/environments/${TOKENS_ENVIRONMENT}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token.trim()}`,
        },
        body: JSON.stringify({ query: QUERY }),
      },
    );
    if (!response.ok) throw new Error(`${response.status}`);
    const body = (await response.json()) as {
      data?: { designTokenCollection?: { items?: { value?: unknown }[] } };
    };
    const value = body.data?.designTokenCollection?.items?.[0]?.value;
    if (typeof value === "string" && HEX.test(value.trim())) {
      return value.trim().toLowerCase();
    }
    throw new Error(`no hex value in ${JSON.stringify(body).slice(0, 200)}`);
  } catch (error) {
    console.warn(`[design-tokens] keeping the CSS crimson: ${String(error)}`);
    return null;
  }
}

/** The rule overriding the light-scheme crimson. Dark keeps its own value. */
export function brandCrimsonCss(hex: string | null): string {
  if (!hex || !HEX.test(hex)) return "";
  return `@media not (prefers-color-scheme: dark){:root{--color-brand-crimson:${hex}}}`;
}
