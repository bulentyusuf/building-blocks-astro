import { WIDEST_SERVED_FILE } from "./image";

// Offer the click only if the enlarged view is at least this much wider.
const MIN_ENLARGE_GAIN = 1.25;

// Mirrors the two widths below. The dialog's md:p-8, its 75vh and the 48rem
// between them must change with these.
export function worthEnlarging({
  shownWidth,
  assetWidth,
  assetHeight,
  viewportWidth,
  viewportHeight,
  rootFontSize,
}: {
  shownWidth: number;
  assetWidth: number;
  assetHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  rootFontSize: number;
}): boolean {
  const byHeight = (0.75 * viewportHeight * assetWidth) / assetHeight;
  const widest =
    viewportWidth >= 48 * rootFontSize
      ? Math.min(viewportWidth - 4 * rootFontSize, byHeight)
      : Math.max(2 * viewportWidth, byHeight);
  const enlarged = Math.min(widest, assetWidth, WIDEST_SERVED_FILE);
  return enlarged >= shownWidth * MIN_ENLARGE_GAIN;
}

// The smallest of the dialog's width, 75vh tall, and the served file's width.
// Accepted: a square picture on a short screen can open smaller than inline.
export function enlargedWidth(width: number, height: number): string {
  return `min(100%, calc(75vh * ${width} / ${height}), ${Math.min(width, WIDEST_SERVED_FILE)}px)`;
}

// On a phone the column is already as wide as the screen, so the picture opens
// wider than it and is dragged: 75vh tall, or twice the screen's width if that
// is more, and never past the served file.
export function pannedWidth(width: number, height: number): string {
  return `min(max(200vw, calc(75vh * ${width} / ${height})), ${Math.min(width, WIDEST_SERVED_FILE)}px)`;
}
