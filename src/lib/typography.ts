// Built by code point, so no invisible character lives in the source.
const NBSP = String.fromCharCode(0x00a0);

const MAX_GLUED = 15;

/**
 * Glues the last two words with a non-breaking space so wrapped text never ends
 * on one word, in every browser. Titles and prose both use it. Never the post
 * h1, where the glued pair can outgrow the column.
 */
export function widont(text: string): string {
  // Below three words the glue makes the whole string unbreakable, and a
  // heading that cannot wrap overflows. A widow is cosmetic; overflow is not.
  const words = text.trim().split(/\s+/u);
  if (words.length < 3) return text;
  // Nor a pair too long for a card on a narrow phone with enlarged text. A last
  // word that long is hardly a widow.
  if (words.slice(-2).join(" ").length > MAX_GLUED) return text;
  // Two words only: gluing three forces a long, unbalanced last line.
  return text.replace(/\s+(\S+)\s*$/u, `${NBSP}$1`);
}
