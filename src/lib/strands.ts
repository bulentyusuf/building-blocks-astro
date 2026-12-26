// The three strands are Contentful categories with fixed slugs. Class strings
// are literal so Tailwind's scanner finds them.
export type Strand = {
  slug: string;
  label: string;
  /** Dot and pressed-chip fill. Cream text sits on it in both schemes. */
  fill: string;
  /** The chip's fill on a post in the strand. Dark text in both schemes. */
  pale: string;
  /** The hard shadow under a card or chip, lifted in dark mode. */
  shadow: string;
  /** A card's shadow, from md: on phones a card runs edge to edge. */
  cardShadow: string;
  /** The feature card's, from md. */
  featureShadow: string;
  /** The colour the page's dots warm to under a mouse. */
  glow: string;
};

export const STRANDS: Strand[] = [
  {
    slug: "blogging",
    label: "Blogging",
    fill: "bg-strand-blogging",
    pale: "bg-strand-blogging-pale",
    shadow: "shadow-[4px_4px_0_var(--color-strand-blogging-shadow)]",
    cardShadow: "md:shadow-[4px_4px_0_var(--color-strand-blogging-shadow)]",
    featureShadow: "md:shadow-[6px_6px_0_var(--color-strand-blogging-shadow)]",
    glow: "[--glow:var(--color-strand-blogging-shadow)]",
  },
  {
    slug: "films",
    label: "Films",
    fill: "bg-strand-films",
    pale: "bg-strand-films-pale",
    shadow: "shadow-[4px_4px_0_var(--color-strand-films-shadow)]",
    cardShadow: "md:shadow-[4px_4px_0_var(--color-strand-films-shadow)]",
    featureShadow: "md:shadow-[6px_6px_0_var(--color-strand-films-shadow)]",
    glow: "[--glow:var(--color-strand-films-shadow)]",
  },
  {
    slug: "games-and-gadgets",
    label: "Games & Gadgets",
    fill: "bg-strand-games",
    pale: "bg-strand-games-pale",
    shadow: "shadow-[4px_4px_0_var(--color-strand-games-shadow)]",
    cardShadow: "md:shadow-[4px_4px_0_var(--color-strand-games-shadow)]",
    featureShadow: "md:shadow-[6px_6px_0_var(--color-strand-games-shadow)]",
    glow: "[--glow:var(--color-strand-games-shadow)]",
  },
];

/** Which button the header marks for a path. A strand page or the archive is
 *  the page itself; a post marks its strand, passed in, without being it. */
export function currentStrand(
  pathname: string,
  postStrand: string | undefined,
): { slug: string; onPost: boolean } | null {
  if (pathname === "/archive") return { slug: "archive", onPost: false };
  const strand = /^\/categories\/([^/]+)$/.exec(pathname);
  if (strand) return { slug: strand[1], onPost: false };
  const post = /^(?:\/de)?\/posts\/[^/]+$/.test(pathname);
  return post && postStrand ? { slug: postStrand, onPost: true } : null;
}

/** A post's strand, or Blogging's colours under its own name when the
 *  category is not one of the three. Null when the post has no category. */
export function strandFor(
  category: { name: string; slug: string } | null | undefined,
): Strand | null {
  if (!category) return null;
  const strand = STRANDS.find((s) => s.slug === category.slug);
  return strand ?? { ...STRANDS[0], slug: category.slug, label: category.name };
}
