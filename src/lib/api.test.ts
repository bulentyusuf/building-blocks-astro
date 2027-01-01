import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The fetchers read secrets through astro:env; here that is the stubbed
// process environment.
vi.mock("astro:env/server", () => ({
  getSecret: (name: string) => process.env[name],
}));

import { getAllAuthors, setRetryDelayForTests } from "./api";

const AUTHORS = {
  data: {
    authorCollection: {
      items: [
        {
          name: "Alex Placeholder",
          slug: "alex-placeholder",
          picture: { url: "https://images.ctfassets.net/placeholder.jpg" },
        },
      ],
    },
  },
};

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const httpError = (status: number, statusText: string) =>
  new Response(JSON.stringify({ errors: [{ message: "upstream" }] }), {
    status,
    statusText,
  });

// A 200 whose body is not JSON, which is what a proxy or edge error page looks
// like from the client side.
const notJson = () =>
  new Response("<html><body>502 Bad Gateway</body></html>", {
    status: 200,
    headers: { "Content-Type": "text/html" },
  });

// Every ms the retry loop would have slept, in order. Assertions can read the
// schedule from here, which the previous real-timer version could only prove by
// taking 1.5 seconds per retry-exhausting case and never checked directly.
let delays: number[] = [];

beforeEach(() => {
  vi.stubEnv("CONTENTFUL_SPACE_ID", "space123");
  vi.stubEnv("CONTENTFUL_ACCESS_TOKEN", "cda-token");
  delays = [];
  setRetryDelayForTests(async (ms) => {
    delays.push(ms);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  // Restore the real backoff, so a future test file importing the fetchers does not
  // silently inherit a no-op delay from this one.
  setRetryDelayForTests();
});

describe("fetchGraphQL", () => {
  it("warns once per retry, with the status and rate-limit reset", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 429,
          statusText: "Too Many Requests",
          headers: { "X-Contentful-RateLimit-Reset": "1" },
        }),
      )
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /^\[contentful\] retry 2\/3: .*429 Too Many Requests \(reset 1s\)/,
    );
  });

  // Known-bad control: a warning on every request would pass the test above.
  it("does not warn when the first attempt succeeds", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok(AUTHORS)));

    await getAllAuthors(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns items and makes a single request when Contentful answers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a 500 and succeeds on the next attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(httpError(500, "Internal Server Error"))
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up after three attempts on a persistent 500", async () => {
    // Built per call, not once: a Response body can only be read once, and the
    // retry loop reads it on every attempt. A shared instance would fail the
    // second read with "Body has already been read", which no real fetch does.
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => httpError(500, "Internal Server Error"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).rejects.toThrow(
      /500 Internal Server Error/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 500ms before attempt two, 1000ms before attempt three: the exponential
    // step, asserted rather than merely waited out.
    expect(delays).toEqual([500, 1000]);
  });

  it("retries a socket-level failure", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 401", async () => {
    const fetchMock = vi.fn().mockResolvedValue(httpError(401, "Unauthorized"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).rejects.toThrow(/401 Unauthorized/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws when a 200 response carries errors and no data", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(ok({ errors: [{ message: "Cannot query field" }] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).rejects.toThrow(/returned errors/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("warns but still returns data on a partial response", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        ok({ ...AUTHORS, errors: [{ message: "UNRESOLVABLE_LINK" }] }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("fails when an error nulls the whole collection", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const errors = [{ message: "INTERNAL_SERVER_ERROR" }];
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(ok({ data: { authorCollection: null }, errors })),
    );

    await expect(getAllAuthors(false)).rejects.toThrow(/no authorCollection/);
  });

  it("reads a collection in a locale the space lacks as empty", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const errors = [{ extensions: { contentful: { code: "UNKNOWN_LOCALE" } } }];
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(ok({ data: { authorCollection: null }, errors })),
    );

    await expect(getAllAuthors(false)).resolves.toEqual([]);
  });

  it("notes rather than warns when the space lacks a requested locale", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const unknownLocale = {
      message: "Requested locale 'de-DE' does not exist in the space",
      extensions: { contentful: { code: "UNKNOWN_LOCALE" } },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(ok({ ...AUTHORS, errors: [unknownLocale] })),
    );

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledOnce();
  });

  it("still warns when an unknown locale comes with another error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const errors = [
      { extensions: { contentful: { code: "UNKNOWN_LOCALE" } } },
      { message: "UNRESOLVABLE_LINK" },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(ok({ ...AUTHORS, errors })),
    );

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("retries an unparseable 200 and succeeds on the next attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => notJson())
      .mockImplementationOnce(async () => ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("names Contentful and quotes the body when it never parses", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => notJson());
    vi.stubGlobal("fetch", fetchMock);

    const error = await getAllAuthors(false).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/unparseable/);
    expect((error as Error).message).toMatch(/502 Bad Gateway/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("attaches the underlying error as the cause of a socket failure", async () => {
    const cause = new Error("ECONNRESET");
    const fetchMock = vi.fn().mockRejectedValue(cause);
    vi.stubGlobal("fetch", fetchMock);

    const error = await getAllAuthors(false).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).cause).toBe(cause);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("names the missing environment variable and never calls fetch", async () => {
    vi.stubEnv("CONTENTFUL_SPACE_ID", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).rejects.toThrow(/CONTENTFUL_SPACE_ID/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trims whitespace out of the space id before building the URL", async () => {
    vi.stubEnv("CONTENTFUL_SPACE_ID", " space123\n");
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await getAllAuthors(false);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://graphql.contentful.com/content/v1/spaces/space123",
    );
  });
});

describe("the retry delay seam", () => {
  it("refuses to be called in a production build", () => {
    // It is exported, so application code can reach it. Disabling the backoff
    // there would turn three spaced retries into three immediate hammers.
    vi.stubEnv("PROD", true);
    expect(() => setRetryDelayForTests(async () => {})).toThrow(
      /must not be called in production/,
    );
  });

  it("restores the real delay when called with no argument", async () => {
    // The default argument is what afterEach relies on to stop a no-op delay
    // leaking into any other file that imports the fetchers.
    setRetryDelayForTests();
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => httpError(503, "Service Unavailable"))
      .mockImplementationOnce(async () => ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    const started = Date.now();
    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    // Real backoff is 500ms before attempt two. Asserting a floor rather than a
    // window keeps this off the flake list on a loaded CI box.
    expect(Date.now() - started).toBeGreaterThanOrEqual(400);
    expect(delays).toEqual([]);
  });
});

describe("retry backoff", () => {
  it("does not delay before the first attempt", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await getAllAuthors(false);
    expect(delays).toEqual([]);
  });

  it("waits once, for the base interval, before a single retry", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => httpError(503, "Service Unavailable"))
      .mockImplementationOnce(async () => ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(delays).toEqual([500]);
  });

  const rateLimited = (reset: string) =>
    new Response("{}", {
      status: 429,
      statusText: "Too Many Requests",
      headers: { "X-Contentful-RateLimit-Reset": reset },
    });

  it("waits out a rate-limit reset longer than the backoff", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rateLimited("3"))
      .mockResolvedValueOnce(rateLimited("2"))
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(delays).toEqual([3000, 2000]);
  });

  it("keeps the backoff when the reset is shorter, missing or not a number", async () => {
    // Known-bad control: a 503's header, or a junk value, must not set the wait.
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rateLimited("junk"))
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 503,
          headers: { "X-Contentful-RateLimit-Reset": "30" },
        }),
      )
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(delays).toEqual([500, 1000]);
  });

  it("waits no longer than a minute for a reset", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(rateLimited("3600"))
      .mockResolvedValueOnce(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(delays).toEqual([60_000]);
  });

  it("does not delay at all when a 4xx fails immediately", async () => {
    const fetchMock = vi.fn().mockResolvedValue(httpError(401, "Unauthorized"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(false)).rejects.toThrow(/401 Unauthorized/);
    expect(delays).toEqual([]);
  });
});

// Contentful caps a collection at 100 items per response and reports the real
// count in `total`. These cover the paging loop that reads the rest, which is
// otherwise only exercised against a space holding more than 100 of something.
describe("collection paging", () => {
  const author = (n: number) => ({
    name: `Author ${n}`,
    slug: `author-${n}`,
    picture: { url: "https://images.ctfassets.net/placeholder.jpg" },
  });

  const page = (items: unknown[], total: number) => ({
    data: { authorCollection: { total, items } },
  });

  // The variables Contentful was actually asked for, per request, in order.
  const variablesOf = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.map(
      (call) => JSON.parse(call[1].body as string).variables,
    );

  it("makes a single request when the first page holds everything", async () => {
    const fetchMock = vi.fn().mockResolvedValue(page([author(1)], 1));
    vi.stubGlobal("fetch", async (...args: unknown[]) =>
      ok(await fetchMock(...args)),
    );

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("pages until it has every item, preserving order", async () => {
    const first = Array.from({ length: 100 }, (_, i) => author(i));
    const second = [author(100), author(101)];

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(page(first, 102))
      .mockResolvedValueOnce(page(second, 102));
    vi.stubGlobal("fetch", async (...args: unknown[]) =>
      ok(await fetchMock(...args)),
    );

    const authors = await getAllAuthors(false);

    expect(authors).toHaveLength(102);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Order matters: the sitemap and the glossary both rely on the API's sort
    // surviving the concatenation.
    expect(authors[0].slug).toBe("author-0");
    expect(authors[101].slug).toBe("author-101");
    // Second request must skip exactly the first page, or items repeat or drop.
    expect(variablesOf(fetchMock).map((v) => v.skip)).toEqual([0, 100]);
    expect(variablesOf(fetchMock).map((v) => v.limit)).toEqual([100, 100]);
  });

  it("stops on an empty page rather than trusting an overstated total", async () => {
    // A total that never arrives would otherwise spin forever, which is a hang
    // rather than a failed build — much harder to diagnose.
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(page([author(1)], 9999))
      .mockResolvedValueOnce(page([], 9999));
    vi.stubGlobal("fetch", async (...args: unknown[]) =>
      ok(await fetchMock(...args)),
    );

    await expect(getAllAuthors(false)).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns an empty array when the collection is absent", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok({ data: {} })));

    await expect(getAllAuthors(false)).resolves.toEqual([]);
  });
});

describe("the two Contentful APIs", () => {
  const sent = (fetchMock: ReturnType<typeof vi.fn>) => ({
    authorization: fetchMock.mock.calls[0][1].headers.Authorization as string,
    preview: JSON.parse(fetchMock.mock.calls[0][1].body as string).variables
      .preview as boolean,
  });

  it("reads published content with the delivery token", async () => {
    vi.stubEnv("CONTENTFUL_PREVIEW_ACCESS_TOKEN", "cpa-token");
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await getAllAuthors(false);
    expect(sent(fetchMock)).toEqual({
      authorization: "Bearer cda-token",
      preview: false,
    });
  });

  it("reads drafts with the preview token, and asks for drafts", async () => {
    vi.stubEnv("CONTENTFUL_PREVIEW_ACCESS_TOKEN", "cpa-token");
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await getAllAuthors(true);
    expect(sent(fetchMock)).toEqual({
      authorization: "Bearer cpa-token",
      preview: true,
    });
  });

  it("fails rather than falling back when the preview token is missing", async () => {
    vi.stubEnv("CONTENTFUL_PREVIEW_ACCESS_TOKEN", "");
    const fetchMock = vi.fn().mockResolvedValue(ok(AUTHORS));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAllAuthors(true)).rejects.toThrow(
      /Missing CONTENTFUL_PREVIEW_ACCESS_TOKEN/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
