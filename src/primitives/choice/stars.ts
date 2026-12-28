"use client";

import { type KeyboardEvent, useRef } from "react";

/** Where a key takes a row of stars: the arrows one at a time, Home and End to its ends. */
function starReached(key: string, star: number, max: number): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return Math.min(max, star + 1);
    case "ArrowLeft":
    case "ArrowDown":
      return Math.max(1, star - 1);
    case "Home":
      return 1;
    case "End":
      return max;
    default:
      return null;
  }
}

/** The places of a row of stars, from the first. */
export function starsUpTo(max: number): number[] {
  return Array.from({ length: max }, (_, at) => at + 1);
}

/**
 * A row of stars as a radio group: one stop in the tab order —the star set, or the first— and
 * the arrows inside. `Priority` and `Rating` ask with it; what a press means is each one's.
 */
export function useStarRadios({
  max,
  chosen,
  nameOf,
  onReach,
}: {
  max: number;
  /** The star that is set; 0, none. */
  chosen: number;
  /** What each star is called: a radio with no name says nothing to whoever does not see it. */
  nameOf: (star: number) => string;
  /** The keyboard reached a star: it is chosen, and the focus goes with it. */
  onReach: (star: number) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  return (star: number) => ({
    ref: (node: HTMLButtonElement | null) => {
      buttons.current[star - 1] = node;
    },
    type: "button" as const,
    role: "radio",
    "aria-checked": chosen === star,
    "aria-label": nameOf(star),
    tabIndex: star === Math.max(chosen, 1) ? 0 : -1,
    onKeyDown: (event: KeyboardEvent) => {
      const next = starReached(event.key, star, max);
      if (next === null) return;
      event.preventDefault();
      onReach(next);
      buttons.current[next - 1]?.focus();
    },
  });
}
