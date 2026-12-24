/* ==================================================================== *
 *  ZOOM — the stops and the turns a document or a photo is read at, shared by the PDF's bar
 *  and the photo's. Pure: checked without a browser.
 * ==================================================================== */

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;

/** Stops a reader actually uses, so a click lands on a round percentage. */
export const ZOOM_STEPS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export type Quarter = 0 | 90 | 180 | 270;

export type Box = { width: number; height: number };

/** Any turn, as one of the four: a page and a photo are read at a right angle or not at all. */
export function quarter(degrees: number): Quarter {
  const turn = ((degrees % 360) + 360) % 360;
  if (turn === 90 || turn === 180 || turn === 270) return turn;
  return 0;
}

/** The room a box takes once turned: on its side, its width is its height. */
export function turned(box: Box, turn: Quarter): Box {
  return turn === 90 || turn === 270 ? { width: box.height, height: box.width } : box;
}

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** The next round stop above or below the scale on screen — which may be under the least of them:
 *  a photo of 4000 px shown whole. Further is never closer. */
export function stepScale(current: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > current + 0.02) ?? MAX_SCALE;
  return (
    [...ZOOM_STEPS].reverse().find((step) => step < current - 0.02) ??
    Math.min(current, MIN_SCALE)
  );
}

/**
 * The scale that shows a photo whole in its pane — never larger than it is.
 *
 * Context: a logo of 80 px blown up to a pane of 900 is a blur nobody asked for; and a photo of
 * 4000 px is fitted under the least a hand zooms to, because «whole» is whole.
 */
export function fitScale(box: Box, pane: Box): number {
  if (box.width <= 0 || box.height <= 0 || pane.width <= 0 || pane.height <= 0) return 1;
  return Math.min(1, pane.width / box.width, pane.height / box.height);
}
