/**
 * Context: `--container-handheld` (40rem, `tokens.css`) in pixels, for the pieces that must
 * decide in code what a container query cannot (`useNarrowBox`). It used to be written twice,
 * and the day one moved the two would have disagreed about what a phone is. Keep it equal to
 * the token.
 */
export const HANDHELD_WIDTH = 640;
