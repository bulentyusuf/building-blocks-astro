import { describe, it, expect } from "vitest";
import { inspectorTags } from "./live-preview";

describe("inspector tags", () => {
  it("leave a published page untouched", () => {
    expect(inspectorTags(false, "entry1", "title")).toEqual({});
    expect(inspectorTags(false, "entry1", "title", "de-DE")).toEqual({});
  });

  it("tag a draft's field with its entry", () => {
    expect(inspectorTags(true, "entry1", "title")).toEqual({
      "data-contentful-entry-id": "entry1",
      "data-contentful-field-id": "title",
    });
  });

  it("name the locale only when one is given", () => {
    expect(inspectorTags(true, "entry1", "content", "de-DE")).toEqual({
      "data-contentful-entry-id": "entry1",
      "data-contentful-field-id": "content",
      "data-contentful-locale": "de-DE",
    });
  });

  it("tag nothing without an entry id, since the editor could not open it", () => {
    expect(inspectorTags(true, undefined, "title")).toEqual({});
  });
});
