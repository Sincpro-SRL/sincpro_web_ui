"use client";

import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { useNarrowBox } from "@sincpro/web-ui/foundations/narrowBox";
import { WIDE_PRESENTS } from "@sincpro/web-ui/views/list/columns";
import type { RefObject } from "react";

/**
 * A narrow LIST — a phone, a drawer, a panel among four — does not offer the presentations
 * that need width: a seven-column table at 360 px is a horizontal scroll nobody reads.
 * There the list shows rows (a stacked card per record: the name, its state, its facts)
 * and the board, and the switcher offers only those. It is the width of the list's own
 * container that decides, not the window's (`useNarrowBox`).
 *
 * Attach `frame` to the list's root element; `offered` is what the switcher may show and
 * `present` what to draw (a wide one that was asked for falls back to rows).
 */
export function useNarrowList(
  presents: readonly ListPresent[] | undefined,
  requested: ListPresent,
  wide: readonly ListPresent[] = WIDE_PRESENTS,
): {
  frame: RefObject<HTMLDivElement | null>;
  offered: readonly ListPresent[];
  present: ListPresent;
} {
  const { box: frame, isNarrow } = useNarrowBox<HTMLDivElement>();
  return { frame, ...narrowed(presents, requested, isNarrow, wide) };
}

/** What a list offers and draws at its width. Only a list that HAS rows folds into them: one
 *  that declares just a table fell back to rows it had no `row` for, and drew empty lines — a
 *  table that scrolls sideways says more. */
export function narrowed(
  presents: readonly ListPresent[] | undefined,
  requested: ListPresent,
  isNarrow: boolean,
  wide: readonly ListPresent[] = WIDE_PRESENTS,
): { offered: readonly ListPresent[]; present: ListPresent } {
  const folds = isNarrow && (presents === undefined || presents.includes("rows"));
  return {
    offered: (presents ?? []).filter((present) => !folds || !wide.includes(present)),
    present: folds && wide.includes(requested) ? "rows" : requested,
  };
}
