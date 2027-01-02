import type { Document } from "@contentful/rich-text-types";

// Link fields are nullable because Contentful returns an unpublished target as null.

// An entry's or an asset's id, which the route cache tags pages with. Optional,
// so a query that feeds no cached page need not select it.
export interface Identified {
  sys?: { id: string };
}

export interface Asset {
  sys: {
    id: string;
  };
  url: string;
  // The caption, never the alt text; many covers are also figures, so one
  // field cannot serve both.
  description: string;
  // Null when unset in Contentful.
  title?: string | null;
  // Only for the placeholder check; never rendered.
  fileName?: string | null;
  // Null on a non-image asset, so every consumer falls back.
  width?: number | null;
  height?: number | null;
  // Set only when a body embed's alt and caption are German.
  lang?: string;
}

export interface AssetLink {
  block: (Asset | null)[];
}

export interface CodeBlock {
  __typename: "CodeBlock";
  sys: { id: string };
  language?: string;
  code: string;
  filename?: string;
}

export interface PromptBlock {
  __typename: "PromptBlock";
  sys: { id: string };
  prompt: string;
  label?: string; // optional header text; falls back to "Prompt" when absent
  image?: (Identified & { url: string; description?: string }) | null; // linked asset; absent on text-only prompts
}

export interface Callout {
  __typename: "Callout";
  sys: { id: string };
  label: string;
  body: { json: Document }; // text, links and lists; no embeds inside a callout
  // Repeated boilerplate (editor's note, spoiler warning) kept out of the
  // search index. Null on callouts saved before the field existed.
  hideFromSearch?: boolean | null;
  // Set only when an English callout stands in on a German page.
  lang?: string;
}

// A word explained in place. Any other type linked from rich text arrives
// without these fields, and so does a term with no German.
export interface GlossaryTerm {
  sys: { id: string };
  term?: string | null;
  definition?: string | null;
}

export interface EntryLink {
  // Block embeds sit between paragraphs.
  block: (CodeBlock | PromptBlock | Callout | null)[];
  // Entries linked from words in the text. Posts only.
  hyperlink?: (GlossaryTerm | null)[];
}

export interface Content {
  json: Document;
  links: {
    assets: AssetLink;
    entries?: EntryLink;
  };
}

export interface Author extends Identified {
  name: string;
  slug?: string; // optional: legacy/draft authors may predate the field
  bio?: Content; // optional: not every author has a bio, and draft-safe
  picture: (Identified & { url: string }) | null;
}

export interface AuthorCollectionResponse {
  data?: {
    authorCollection?: {
      items: Author[];
    };
  };
}

export interface CoverImage extends Identified {
  url: string;
  // The alt text. Null when unset; consumers fall back to "".
  title?: string | null;
  // Only for the placeholder check; never rendered.
  fileName?: string | null;
}

export interface Category extends Identified {
  name: string;
  slug: string;
  description?: string;
}

// Up to three per post. The glossary is a text index, so no thumbnail.
export interface Tag extends Identified {
  name: string;
  slug: string;
  description?: string;
}

export interface TagCollectionResponse {
  data?: {
    tagCollection?: {
      items: Tag[];
    };
  };
}

export interface Post extends Identified {
  slug: string;
  title: string;
  coverImage?: CoverImage | null;
  date: string;
  updatedDate?: string; // optional, only set when post has been updated
  // Section stamps and a numbered ToC; post detail only.
  numberedSections?: boolean | null;

  excerpt: string;
  content: Content;
  category?: Category | null; // single reference; optional so untagged posts don't break
  // Read through postTags() in tags.ts.
  tagsCollection?: { items: (Tag | null)[] };
  // Ordered, lead first. Read through postAuthors() in authors.ts.
  authorsCollection?: { items: (Author | null)[] };
}

export interface CategoryCollectionResponse {
  data?: {
    categoryCollection?: {
      items: Category[];
    };
  };
}

export interface PostCollectionResponse {
  data?: {
    postCollection?: {
      items: Post[];
    };
  };
}

// getAllPosts' shape: no `content`, and authors typed without `bio` so a
// list-sourced post cannot silently render an empty bio.
export type ListPost = Omit<Post, "content" | "authorsCollection"> & {
  authorsCollection?: { items: (Omit<Author, "bio"> | null)[] };
};

export interface ListPostCollectionResponse {
  data?: {
    postCollection?: {
      items: ListPost[];
    };
  };
}

export interface Page {
  slug: string;
  title: string;
  body: Content;
  sys: {
    id: string;
    publishedAt: string | null;
    firstPublishedAt: string | null;
  };
}

export interface PageMeta {
  slug: string;
  sys: {
    publishedAt: string | null;
    firstPublishedAt: string | null;
  };
}

export interface PageCollectionResponse {
  data?: {
    pageCollection?: {
      items: Page[];
    };
  };
}
