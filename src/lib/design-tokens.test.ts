import { describe, expect, it, vi } from "vitest";
import { brandCrimsonCss, fetchBrandCrimson } from "./design-tokens";

const answer = (value: unknown, ok = true) =>
  (async () =>
    new Response(
      JSON.stringify({
        data: { designTokenCollection: { items: [{ value }] } },
      }),
      { status: ok ? 200 : 404 },
    )) as unknown as typeof fetch;

describe("fetchBrandCrimson", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});

  it("returns a hex colour from the test environment", async () => {
    expect(await fetchBrandCrimson("space", "token", answer("#1F7A72"))).toBe(
      "#1f7a72",
    );
  });

  it("falls back on anything that is not a six-digit hex", async () => {
    // Known-bad: a value that would break out of the style rule.
    const bad = "red}body{display:none";
    expect(await fetchBrandCrimson("space", "token", answer(bad))).toBeNull();
    expect(await fetchBrandCrimson("space", "token", answer(42))).toBeNull();
  });

  it("falls back on a failed request or missing credentials", async () => {
    expect(
      await fetchBrandCrimson("space", "token", answer("#1f7a72", false)),
    ).toBeNull();
    const throws = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await fetchBrandCrimson("space", "token", throws)).toBeNull();
    expect(await fetchBrandCrimson(undefined, "token", answer("#1f7a72"))).toBe(
      null,
    );
  });
});

describe("brandCrimsonCss", () => {
  it("overrides the light scheme only", () => {
    expect(brandCrimsonCss("#1f7a72")).toBe(
      "@media not (prefers-color-scheme: dark){:root{--color-brand-crimson:#1f7a72}}",
    );
  });

  it("renders nothing without a valid colour", () => {
    expect(brandCrimsonCss(null)).toBe("");
    expect(brandCrimsonCss("red}body{")).toBe("");
  });
});
