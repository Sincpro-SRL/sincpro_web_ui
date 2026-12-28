"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type Pile, pileItems } from "@sincpro/web-ui/foundations/grouping";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { type DataColumn, sortReaderOf } from "@sincpro/web-ui/primitives/table/dataColumn";
import { sortRows, type SortState } from "@sincpro/web-ui/primitives/table/sorting";
import {
  entriesOfPiles,
  entriesOfRows,
  entriesOfTree,
  type GroupColumn,
  pilesOfLevels,
  sortPiles,
  type TableEntry,
  withDetails,
} from "@sincpro/web-ui/primitives/table/tableEntries";
import { type TableTree, treeRows } from "@sincpro/web-ui/primitives/table/treeRows";
import { type ReactNode, useCallback, useMemo, useState } from "react";

/** Who puts the rows of a set in the order `sort` says. */
export type SortingMode = "client" | "server";

/** What a table is told of its SET: the records, in which order, in which groups, and what hangs
 *  from each one. */
export type TableSetProps<T> = {
  data: readonly T[];
  columns: readonly DataColumn<T>[];
  getRowId: (row: T) => string;
  /** The order, outermost first: the second criterion decides only between rows the first
   *  leaves equal. Empty or absent is «as they came». */
  sort?: readonly SortState[];
  /**
   * Who puts the rows in that order. `client`, the default: the table, reading each column's
   * `value`. `server`: they come in it — a page of a set kept elsewhere — and the table only
   * draws the arrows and says what was pressed (`onSortChange`).
   *
   * Context: a page the server ordered was ordered AGAIN here, by another rule — where a blank
   * goes, what comes after an accent —, so the rows moved from where the server had put them,
   * and the last row of a page was not the one before the first of the next.
   */
  sortingMode?: SortingMode;
  /**
   * The LEVELS the set is split by, from the outside in. Empty or absent
   * means «not grouped».
   *
   * Several, because grouping is not one question: «by customer and then by
   * month» is a tree and not a list of piles. The order IS the hierarchy.
   */
  levels?: readonly GroupColumn<T>[];
  /** Group keys that are closed (`pathKey`). Same keys as `ListGroup.collapsed`, so the
   *  table does not reopen what rows just folded. Absent, the table keeps them itself. */
  collapsed?: readonly string[];
  onGroupToggle?: (key: string) => void;
  /**
   * The piles ALREADY counted by whoever keeps the data — «187» over the whole set, not
   * the 12 rows of the page. Given, the table draws them as they come (their order, their
   * labels, their `detail`) instead of grouping `data` by `levels`.
   */
  piles?: readonly Pile<T>[];
  /** A pile shows its first page and counts them all: this asks for the next ones, and
   *  the table offers it under each pile that holds fewer than it counts. */
  onMore?: (pile: Pile<T>) => void;
  /** How many piles the first level holds over the whole set, when `piles` is its first
   *  page — see `Grouping.pilesCount`. The levels below say theirs in `Pile.pilesCount`. */
  pilesCount?: number;
  /** What the next «more groups» brings at the first level: `false` = no next page. */
  morePiles?: number | false;
  /** Asks for the next page of piles under `parent` (`null` = the first level). */
  onMorePiles?: (parent: Pile<T> | null) => void;
  /**
   * What a row holds, opened UNDER it by an arrow at its start — an invoice's lines, a
   * delivery's stops — to compare several without leaving the list. `null` for a row that
   * holds nothing: it gets no arrow. A press on the row still does what it did.
   *
   * What is returned is mounted when its row opens and not before: a component that reads
   * from the server asks for the rows a person opened, never for the whole page.
   */
  detail?: (row: T) => ReactNode;
  /**
   * The rows hang from one another — a chart of accounts, the parts of an assembly —: `data` is
   * the first level, and the arrow of the first column opens what each one holds, with the
   * same columns. Sorting orders each level; the footer sums the first one. Off while grouped:
   * a group is a value the rows share, not a record they hang from. See `TableTree`.
   */
  tree?: TableTree<T>;
};

/** The set as the table draws it. */
export type TableSet<T> = {
  /** The body, line by line. */
  readonly entries: readonly TableEntry<T>[];
  /** The groups, whoever made them; `undefined` when there are none. */
  readonly groups: readonly Pile<T>[] | undefined;
  /** Folds or opens a group, by its `pathKey`. `undefined`: nothing here folds them. */
  readonly toggleGroup: ((key: string) => void) | undefined;
  /** The tree the rows hang in, while the set is not grouped. */
  readonly tree: TableTree<T> | undefined;
  readonly toggleBranch: (row: T) => void;
  /** The rows whose detail is open, by id. */
  readonly opened: ReadonlySet<string>;
  readonly toggleDetail: (id: string) => void;
  /** Every record the selection can reach, drawn or folded: «select all» over a grouped list
   *  means all of them, not the ones whose pile happens to be open. */
  readonly reach: readonly string[];
};

const NONE: ReadonlySet<string> = new Set();

/** The same set with `key` in it, or without it when it was. */
function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

/**
 * The set of a table, decided once: in which order, in which groups, which are open and what is
 * under each row. The table draws the lines this answers and knows nothing of where they came
 * from — grouped here or on a server, hanging from one another or flat.
 */
export function useTableSet<T extends object>({
  data,
  columns,
  getRowId,
  sort,
  sortingMode = "client",
  levels,
  collapsed,
  onGroupToggle,
  piles,
  onMore,
  pilesCount,
  morePiles,
  onMorePiles,
  detail,
  tree: declaredTree,
}: TableSetProps<T>): TableSet<T> {
  const { locale } = useUiCopy();

  /* The order goes before the groups: each one keeps the order its rows came in. */
  const criteria = sortingMode === "server" ? undefined : sort;
  const inOrder = useCallback(
    (rows: readonly T[]) => sortRows(rows, criteria, sortReaderOf(columns), locale),
    [criteria, columns, locale],
  );
  const rows = useMemo(() => inOrder(data), [inOrder, data]);

  const groups = useMemo(() => {
    if (piles !== undefined) return piles;
    if (levels === undefined || levels.length === 0) return undefined;
    /* Made here, so put in order here, whoever ordered the rows: a server that gave a page in
       order says nothing of the groups that page makes. */
    return sortPiles(pilesOfLevels(rows, levels), sort, columns, locale);
  }, [piles, levels, rows, sort, columns, locale]);

  /* Groups start open: grouping and then having to open each group is two gestures for what
     was asked for in one. */
  const [ownFolded, setOwnFolded] = useState(NONE);
  const folded = useMemo(
    () => (collapsed === undefined ? ownFolded : new Set(collapsed)),
    [collapsed, ownFolded],
  );
  /* Told which are folded and not whom to ask: the application folds them, elsewhere. */
  const canFold = collapsed === undefined || onGroupToggle !== undefined;
  const toggleGroup = (key: string) => {
    if (collapsed === undefined) setOwnFolded((now) => toggled(now, key));
    onGroupToggle?.(key);
  };

  const tree = groups === undefined ? declaredTree : undefined;
  const [ownOpen, setOwnOpen] = useState(() => declaredTree?.defaultOpen ?? NONE);
  const open = tree?.open ?? ownOpen;
  const toggleBranch = (row: T) => {
    const id = getRowId(row);
    const next = toggled(open, id);
    setOwnOpen(next);
    tree?.onOpenChange?.(next, { row, open: next.has(id) });
  };

  const [opened, setOpened] = useState(NONE);
  const toggleDetail = (id: string) => setOpened((now) => toggled(now, id));

  /* Kept while the set is the same: scrolling a long table draws it again at every step, and
     the lines of five thousand rows are not worked out at each one. */
  const asks = useLatest({ onMore, onMorePiles });
  const pagesRows = onMore !== undefined;
  const pagesPiles = onMorePiles !== undefined;
  const listed = useMemo(() => {
    if (tree !== undefined) {
      return entriesOfTree(data, tree, getRowId, (row) => open.has(getRowId(row)), inOrder);
    }
    if (groups === undefined) return entriesOfRows(rows, getRowId);
    return entriesOfPiles(groups, {
      columns,
      levels,
      keyOf: getRowId,
      folded,
      onMore: pagesRows ? (pile) => asks.current.onMore?.(pile) : undefined,
      paging: {
        pilesCount,
        morePiles,
        onMorePiles: pagesPiles ? (parent) => asks.current.onMorePiles?.(parent) : undefined,
      },
    });
  }, [
    tree,
    data,
    open,
    inOrder,
    groups,
    rows,
    columns,
    levels,
    getRowId,
    folded,
    pagesRows,
    pilesCount,
    morePiles,
    pagesPiles,
    asks,
  ]);
  const entries = useMemo(
    () => (detail === undefined ? listed : withDetails(listed, opened, detail)),
    [listed, opened, detail],
  );

  const reach = useMemo(
    () =>
      (groups !== undefined
        ? pileItems(groups)
        : tree !== undefined
          ? treeRows(data, tree.childrenOf)
          : rows
      ).map(getRowId),
    [groups, tree, data, rows, getRowId],
  );

  return {
    entries,
    groups,
    toggleGroup: canFold ? toggleGroup : undefined,
    tree,
    toggleBranch,
    opened,
    toggleDetail,
    reach,
  };
}
