import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Browser } from "playwright-core";
import { launch, open } from "./site";

// The enlarge button wraps the picture, so its name is all a screen reader
// says of it. The name must carry the alt, or the picture goes unannounced.

vi.mock("../lib/api", async () => (await import("./fixtures")).api);

const POST = "posts/[slug].astro";

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

it("names each enlarge button with its picture's alt", async () => {
  const { page, context } = await open(browser, POST);
  try {
    const alts = await page
      .locator("button > img[data-lightbox]")
      .evaluateAll((images) => images.map((i) => (i as HTMLImageElement).alt));
    expect(alts.length).toBeGreaterThan(0);
    for (const alt of alts) {
      await expect
        .poll(() =>
          page
            .getByRole("button", { name: `Enlarge image: ${alt}`, exact: true })
            .count(),
        )
        .toBe(1);
    }
  } finally {
    await context.close();
  }
});

it("would miss the alt if the button were named by aria-label", async () => {
  const { page, context } = await open(browser, POST);
  try {
    await page.evaluate(() => {
      const bad = document.createElement("button");
      bad.setAttribute("aria-label", "Enlarge the planted image");
      bad.innerHTML = '<img alt="A planted picture" src="data:,">';
      document.querySelector("main")!.append(bad);
    });
    expect(
      await page.getByRole("button", { name: /A planted picture/ }).count(),
    ).toBe(0);
    await expect
      .poll(() =>
        page
          .getByRole("button", {
            name: "Enlarge the planted image",
            exact: true,
          })
          .count(),
      )
      .toBe(1);
  } finally {
    await context.close();
  }
});
