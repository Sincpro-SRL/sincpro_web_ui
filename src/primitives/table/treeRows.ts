/* ==================================================================== *
 *  TREE ROWS — rows that hang from one another, in a table.
 *
 *      cuenta                       debe        haber       saldo
 *      ▾ 1 Activo              182.340,00   30.000,00  152.340,00
 *        ▾ 1.1 Activo corriente …
 *            1.1.01 Caja       …
 *        ▸ 1.2 Activo no corriente …
 *
 *  Context: a chart of accounts, the parts of an assembly, the tasks of a work breakdown, the
 *  locations of a warehouse: every row is a RECORD, its parent too, with the same columns. It
 *  is not grouping — a group is a value the rows share and is no record — and it is not `Tree`,
 *  which has a name and one figure, to choose from: here the columns are the point.
 *
 *  A parent's figures are its own, as the server says them (an account that sums the ones
 *  under it): the table adds nothing up, and its footer sums the first level only — summing
 *  every row would count each amount once per level.
 *
 *  Plain and without `"use client"`: a server decides which rows start open.
 * ==================================================================== */

/** The rows of a table that hang from one another. See the file's header. */
export type TableTree<T> = {
  /** What hangs from a row. `undefined` when it holds nothing — or, with `hasChildren` saying
   *  that it does, when they have not been read yet: the row opens and says it is reading. */
  childrenOf: (row: T) => readonly T[] | undefined;
  /** Whether a row holds others, for children read from the server as it opens. By default,
   *  whether `childrenOf` has any. */
  hasChildren?: (row: T) => boolean;
  /** The rows that are open, by id. The table keeps them itself when it is omitted. */
  open?: ReadonlySet<string>;
  /** The ones that start open while the table keeps them: `openToLevel(rows, …, 2)`. Read when
   *  it is mounted — with rows that arrive later, `open` is the application's. */
  defaultOpen?: ReadonlySet<string>;
  /** A row was opened or closed: the whole set, and which one — the one to read. */
  onOpenChange?: (open: ReadonlySet<string>, changed: { row: T; open: boolean }) => void;
  /** How many a row holds when `childrenOf` brings its first page, and the way to the next. */
  countOf?: (row: T) => number | undefined;
  onMore?: (row: T) => void;
  /** The column that carries the arrow and the indentation. By default the first one as
   *  declared, wherever the person moved it. */
  column?: string;
};

/** Whether a row holds others, in hand or still on the server. */
export function holdsRows<T>(
  tree: Pick<TableTree<T>, "childrenOf" | "hasChildren">,
  row: T,
): boolean {
  return tree.hasChildren?.(row) ?? (tree.childrenOf(row)?.length ?? 0) > 0;
}

/**
 * The ids open so that `levels` levels are seen: `1` only the first, `2` what hangs from it,
 * and so on; without it, everything in hand. For «Abrir todo» and for how a tree starts.
 */
export function openToLevel<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  childrenOf: (row: T) => readonly T[] | undefined,
  levels = Number.POSITIVE_INFINITY,
): ReadonlySet<string> {
  const open = new Set<string>();
  const walk = (level: readonly T[], depth: number) => {
    if (depth >= levels) return;
    for (const row of level) {
      const children = childrenOf(row);
      if (children === undefined || children.length === 0) continue;
      open.add(keyOf(row));
      walk(children, depth + 1);
    }
  };
  walk(rows, 1);
  return open;
}

/** One line of the tree as the table draws it. */
export type TreeLine<T> =
  | { kind: "row"; row: T; depth: number; holds: boolean; open: boolean }
  | { kind: "reading"; of: T; depth: number }
  | { kind: "more"; of: T; depth: number; shown: number; count: number };

/** The tree as the sequence of lines seen, each level in `inOrder`'s. */
export function treeLines<T>(
  rows: readonly T[],
  tree: TableTree<T>,
  isOpen: (row: T) => boolean,
  inOrder: (level: readonly T[]) => readonly T[],
  depth = 0,
): TreeLine<T>[] {
  return inOrder(rows).flatMap((row): TreeLine<T>[] => {
    const holds = holdsRows(tree, row);
    const open = holds && isOpen(row);
    const line: TreeLine<T> = { kind: "row", row, depth, holds, open };
    if (!open) return [line];
    const children = tree.childrenOf(row);
    if (children === undefined) return [line, { kind: "reading", of: row, depth: depth + 1 }];
    const count = tree.countOf?.(row) ?? children.length;
    return [
      line,
      ...treeLines(children, tree, isOpen, inOrder, depth + 1),
      ...(count > children.length
        ? [
            {
              kind: "more" as const,
              of: row,
              depth: depth + 1,
              shown: children.length,
              count,
            },
          ]
        : []),
    ];
  });
}

/** Every row in hand, at any level, open or not: what «select all» reaches. */
export function treeRows<T>(
  rows: readonly T[],
  childrenOf: (row: T) => readonly T[] | undefined,
): T[] {
  return rows.flatMap((row) => [row, ...treeRows(childrenOf(row) ?? [], childrenOf)]);
}
