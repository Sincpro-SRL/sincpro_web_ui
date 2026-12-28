"use client";

import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { sortItems } from "@sincpro/web-ui/components/listing/SortMenu";
import {
  pathKey,
  type Pile,
  pileIsOpen,
  pilesOf,
} from "@sincpro/web-ui/foundations/grouping";
import type { ListSet, ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useCallback, useMemo } from "react";

/**
 * The set as every face draws it, decided once: in which order, in which piles, and what a press
 * does. One hand-off for all of them — a `List.Present` of the application's, a floor plan, the
 * rows —, so switching face changes none of it.
 */
export function useListSet<T extends object>(
  {
    items,
    keyOf,
    sort,
    sortable,
    group,
    selection,
    onOpen,
    onPeek,
    onChoose,
    rowClick = "peek",
  }: ListViewProps<T>,
  present: ListPresent,
): ListSet<T> {
  /* Sorting goes BEFORE grouping and not after, and it is not indifferent: grouping
     preserves the order of appearance within each bucket, so sorting
     first sorts the rows of each bucket. The other way round N
     buckets would have to be reordered and the order among them would be left to chance.

     The table sorts inside —it is TanStack— so there it is let through: sorting twice
     breaks nothing, but it is pointless work on every render. */
  const ordered = useMemo(
    () =>
      present === "table" || sortable === undefined
        ? items
        : sortItems(items, sortable, sort),
    [items, present, sortable, sort],
  );
  /* The one line that makes a view groupable: the tree it was handed, or the
     one built with the rows in hand. */
  const piles = useMemo(() => pilesOf(ordered, group), [group, ordered]);
  const isOpen = useCallback((pile: Pile<T>) => pileIsOpen(pile, group), [group]);

  /* Choosing, the press chooses and the ways in (👁 ↗) are not offered: a chooser's row answers.
     Else the body of a row, a card: the look first unless the list says the page. */
  const isChoosing = onChoose !== undefined;
  const looking = rowClick === "open" ? (onOpen ?? onPeek) : (onPeek ?? onOpen);
  const press = onChoose ?? looking;
  const onToggle = group?.onToggle;
  const isPagingPiles = group?.pilesCount !== undefined || group?.onMorePiles !== undefined;
  return {
    items: ordered,
    keyOf,
    piles,
    isOpen,
    ...(onToggle === undefined
      ? {}
      : { toggle: (pile: Pile<T>) => onToggle(pathKey(pile.path)) }),
    page: group?.onPage,
    ...(group?.onMore === undefined ? {} : { more: group.onMore }),
    ...(!isPagingPiles
      ? {}
      : {
          pilesPaging: {
            ...(group.pilesCount === undefined ? {} : { pilesCount: group.pilesCount }),
            ...(group.morePiles === undefined ? {} : { morePiles: group.morePiles }),
            ...(group.onMorePiles === undefined ? {} : { onMorePiles: group.onMorePiles }),
          },
        }),
    ...(selection === undefined
      ? {}
      : {
          selection: { count: selection.count, has: selection.has, toggle: selection.toggle },
        }),
    ...(press === undefined ? {} : { press }),
    ...(onPeek === undefined || isChoosing ? {} : { peek: onPeek }),
    ...(onOpen === undefined || isChoosing ? {} : { open: onOpen }),
  };
}
