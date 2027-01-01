"use client";

import type { Box } from "@sincpro/web-ui/components/guide/place";
import { type GuideTarget, selectorOf } from "@sincpro/web-ui/components/guide/selector";

/** `display: contents` has no box of its own (a `GuideSpot`): its box is its children's. */
function wraps(element: Element): boolean {
  return getComputedStyle(element).display === "contents";
}

/** Whether it is meant to be seen. A phone that takes no more updates has no `checkVisibility`
 *  (Safari 17.4, 2024), and the tour stopped at its first step there, over a veiled page. */
function isSeen(element: Element): boolean {
  return typeof element.checkVisibility === "function"
    ? element.checkVisibility({ visibilityProperty: true })
    : getComputedStyle(element).visibility === "visible";
}

/** The element's box on screen, `null` when it has none — hidden, or not laid out. A
 *  `GuideSpot` measures as the union of what it wraps. */
export function boxOf(element: Element): Box | null {
  if (wraps(element)) {
    const boxes = [...element.children].map(boxOf).filter((box): box is Box => box !== null);
    if (boxes.length === 0) return null;
    const top = Math.min(...boxes.map((box) => box.top));
    const left = Math.min(...boxes.map((box) => box.left));
    const bottom = Math.max(...boxes.map((box) => box.top + box.height));
    const right = Math.max(...boxes.map((box) => box.left + box.width));
    return { top, left, width: right - left, height: bottom - top };
  }
  if (!isSeen(element)) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

export type Found = {
  /** The first match that is on screen. */
  shown: Element | null;
  /** A match that exists but is not on screen — the sidebar beside the view, on a phone. */
  hidden: Element | null;
};

/** Of every match, the one on screen wins: the same sidebar is laid out twice on a phone —
 *  hidden beside the view, and shown in the drawer. */
export function findTarget(target: GuideTarget, root: ParentNode = document): Found {
  const matches =
    typeof target === "function"
      ? [target()].filter((one): one is Element => one !== null && one !== undefined)
      : [...root.querySelectorAll(selectorOf(target))];
  return {
    shown: matches.find((one) => boxOf(one) !== null) ?? null,
    hidden: matches.find((one) => boxOf(one) === null) ?? null,
  };
}

/** What to scroll so the target is in view: a `GuideSpot` has no box to scroll to, its first
 *  child does. */
export function scrollable(element: Element): Element {
  return wraps(element) ? (element.firstElementChild ?? element) : element;
}
