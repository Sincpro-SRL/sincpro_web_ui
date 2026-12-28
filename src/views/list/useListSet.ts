"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  pathKey,
  type Pile,
  pileIsOpen,
  pilesOf,
} from "@sincpro/web-ui/foundations/grouping";
import { sortReaderOf } from "@sincpro/web-ui/primitives/table/dataColumn";
import {
  type SortReader,
  sortRows,
  type SortState,
} from "@sincpro/web-ui/primitives/table/sorting";
import { sortPiles } from "@sincpro/web-ui/primitives/table/tableEntries";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useCallback, useMemo } from "react";

type ListOrder<T extends object> = Pick<
  ListViewProps<T>,
  "sort" | "sortable" | "sortingMode" | "columns"
>;

/** What a face reads each field by to put the records in order; nothing, when they come in it. */
function orderReaderOf<T extends object>(
  { sortable, sortingMode, columns }: ListOrder<T>,
  present: ListPresent,
): SortReader<T> | undefined {
  if (sortingMode === "server") return undefined;
  const byColumn = sortReaderOf(columns);
  const byField: SortReader<T> = (key) => sortable?.find((one) => one.field === key)?.value;
  if (sortingMode === "client") return (key) => byField(key) ?? byColumn(key);
  /* Nobody said who puts them in order: each face by what it always read. */
  return present === "table" ? byColumn : byField;
}

/**
 * Puts records of the list in the order it has, in a face — all of them, or what hangs from one.
 *
 * As they came when the screen says so (`sortingMode`), and when it sorts by a field of
 * `sortable` this face has nothing to read by: whoever keeps the set put them in order, and going
 * by the criteria that are left would undo it.
 */
export function useListOrder<T extends object>(
  { sort, sortable, sortingMode, columns }: ListOrder<T>,
  present: ListPresent,
): (records: readonly T[]) => readonly T[] {
  const { locale } = useUiCopy();
  return useMemo(() => {
    const read = orderReaderOf({ sortable, sortingMode, columns }, present);
    const isUnread = ({ key }: SortState) =>
      read?.(key) === undefined && sortable?.some((one) => one.field === key) === true;
    if (read === undefined || sort?.some(isUnread) === true) return (records) => records;
    return (records) => sortRows(records, sort, read, locale);
  }, [sort, sortable, sortingMode, columns, present, locale]);
}

/**
 * The set as every face draws it, decided once: in which order, in which piles, and what a press
 * does. One hand-off for all of them — the table, the rows, a floor plan, a `List.Present` of the
 * application's —, so switching face changes none of it.
 */
export function useListSet<T extends object>(
  list: ListViewProps<T>,
  present: ListPresent,
): ListSet<T> {
  const {
    items,
    keyOf,
    sort,
    sortingMode,
    columns,
    group,
    selection,
    onOpen,
    onPeek,
    onChoose,
    rowClick = "peek",
  } = list;
  const { locale } = useUiCopy();
  /* The order goes before the groups: each one keeps the order its records came in. */
  const inOrder = useListOrder(list, present);
  const ordered = useMemo(() => inOrder(items), [inOrder, items]);
  /* The one line that makes a view groupable: the tree it was handed, or the
     one built with the rows in hand — whose groups go by what their columns add up to. */
  const isMadeHere = group?.piles === undefined;
  const isByColumn =
    sortingMode === "client" || (sortingMode === undefined && present === "table");
  const piles = useMemo(() => {
    const made = pilesOf(ordered, group);
    return made !== null && isMadeHere && isByColumn
      ? sortPiles(made, sort, columns, locale)
      : made;
  }, [group, ordered, isMadeHere, isByColumn, sort, columns, locale]);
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
            pilesCount: group.pilesCount,
            morePiles: group.morePiles,
            onMorePiles: group.onMorePiles,
          },
        }),
    ...(selection === undefined
      ? {}
      : {
          selection: { count: selection.count, has: selection.has, toggle: selection.toggle },
        }),
    press,
    ...(onPeek === undefined || isChoosing ? {} : { peek: onPeek }),
    ...(onOpen === undefined || isChoosing ? {} : { open: onOpen }),
  };
}
