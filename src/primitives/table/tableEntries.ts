import {
  pathKey,
  type Pile,
  type PileFoot,
  pileFoot,
  pileItems,
  pilesFoot,
  pilesFrom,
  type PilesPaging,
} from "@sincpro/web-ui/foundations/grouping";
import { type DataColumn, pileAggregate } from "@sincpro/web-ui/primitives/table/dataColumn";
import { levelNameOf } from "@sincpro/web-ui/primitives/table/levels";
import { sortRows, type SortState } from "@sincpro/web-ui/primitives/table/sorting";
import { type TableTree, treeLines } from "@sincpro/web-ui/primitives/table/treeRows";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE BODY OF A TABLE AS A SEQUENCE — one line after another, whoever arranged the set.
 *
 *  Context: the body was drawn from three shapes — a tree of groups built from the page, the
 *  groups a server counted, the rows of a tree of records —, each with its own way of folding,
 *  of paging and of saying what it holds. Drawn, they are the same thing: a list of lines, some
 *  a record and some about the ones under them. So each shape is turned into that list once,
 *  here, and the table draws lines.
 *
 *  It has to be a list and not nested markup for two reasons: past a few hundred lines only the
 *  ones in view are drawn (`rowWindow`), and that counts positions; and rows nested per group
 *  are matched by position when they move, which remounts them with the focus inside.
 *
 *  Pure and without `"use client"`: this is where grouping, folding and paging are tested.
 * ==================================================================== */

/**
 * ONE LEVEL, as a table needs it.
 *
 * The identity is the LEVEL's and not the field's: one `registered_at`
 * set by month and by day makes two cuts, and with the field's name they would be the
 * same one repeated. `keyOf` gives the engine's key —the same one the other
 * presentations build, so what is folded holds for all— and `labelOf` reads it in the
 * active language.
 */
export type GroupColumn<T> = {
  /** The level's identity: `levelKey(level)`. */
  id: string;
  /** What the cut is called, to the left of the value. Without it, «Septiembre» does not
   *  say whether it is when it was registered or when it was run. */
  label: string;
  /** Which pile each row goes to at this level. */
  keyOf: (item: T) => string;
  /** How that key is read. */
  labelOf: (key: string) => string;
};

/**
 * Choosing a group whole — the check on its band, beside its name. `key` is the pile's
 * `pathKey`; `state` is `"some"` while part of it is chosen (the half check).
 *
 * Context: a bulk action over «every due of December» had to filter the list first and then
 * «choose the N that match». The rows of a closed group are not even in hand, so what «the
 * group» means is whoever keeps the selection's to say — its question on the server.
 */
export type PileChoice = {
  state: (key: string) => boolean | "some";
  toggle: (key: string) => void;
};

/**
 * Choosing whole groups when every row of theirs is in hand: a group is its rows. All of them
 * chosen, some, or none; a press takes them all, or leaves them when they were.
 */
export function choiceByRows<T>(
  piles: readonly Pile<T>[],
  keyOf: (item: T) => string,
  selected: ReadonlySet<string>,
  onSelectedChange: (next: Set<string>) => void,
): PileChoice {
  const rowsOf = new Map<string, readonly string[]>();
  const read = (level: readonly Pile<T>[]) => {
    for (const pile of level) {
      rowsOf.set(pathKey(pile.path), pileItems([pile]).map(keyOf));
      read(pile.piles);
    }
  };
  read(piles);
  const state = (key: string) => {
    const rows = rowsOf.get(key) ?? [];
    const chosen = rows.filter((row) => selected.has(row)).length;
    return chosen === 0 ? false : chosen === rows.length ? true : "some";
  };
  return {
    state,
    toggle: (key) => {
      const next = new Set(selected);
      const isWhole = state(key) === true;
      for (const row of rowsOf.get(key) ?? []) {
        if (isWhole) next.delete(row);
        else next.add(row);
      }
      onSelectedChange(next);
    },
  };
}

/** Where a row of a tree is. */
export type BranchPlace = {
  readonly depth: number;
  /** It holds others, in hand or still on the server. */
  readonly holds: boolean;
  readonly open: boolean;
};

/** A group's header. */
export type PileEntry<T> = {
  readonly kind: "pile";
  readonly key: string;
  readonly pile: Pile<T>;
  /** What cut this pile, as a person reads it — with several levels a bare «2026-09» is
   *  ambiguous. */
  readonly level: string;
  /** What each column adds up to in the pile, column by column (`null` = nothing to say). */
  readonly totals: readonly (number | null)[];
  readonly open: boolean;
};

/** A record. */
export type RecordEntry<T> = {
  readonly kind: "record";
  readonly key: string;
  /** The record's. The same as `key`, but for one that is in two groups at once. */
  readonly id: string;
  readonly item: T;
  readonly branch?: BranchPlace | undefined;
};

/** One line of the body: a group's header, a record, or what goes under one of them. */
export type TableEntry<T> =
  | PileEntry<T>
  | RecordEntry<T>
  /** What an open row of a tree holds is on its way. */
  | { readonly kind: "reading"; readonly key: string; readonly depth: number }
  /** What an open row holds, right under it. `of` is its record. */
  | {
      readonly kind: "detail";
      readonly key: string;
      readonly of: string;
      readonly content: ReactNode;
    }
  /** The «show more» under a pile that holds fewer records than it counts — or after a level
   *  that holds fewer piles than it counts («Ver 50 grupos más»). */
  | {
      readonly kind: "more";
      readonly key: string;
      readonly depth: number;
      readonly foot: PileFoot;
      readonly of: "rows" | "piles";
      readonly more: () => void;
    };

/* A line that is no record is keyed under a character no record's id has, so one can never be
   taken for the other. */
const keyed = (kind: string, of: string) => `\u0000${kind}${of}`;

/* ── Groups ─────────────────────────────────────────────────────────── */

/** The rows split by the levels, in the order they came: the piles of a table that groups what
 *  it was given. */
export function pilesOfLevels<T>(
  rows: readonly T[],
  levels: readonly GroupColumn<T>[],
): readonly Pile<T>[] {
  const byId = new Map(levels.map((level) => [level.id, level]));
  return pilesFrom(
    rows,
    levels.map((level) => ({ field: level.id })),
    (row, { field }) => byId.get(field)?.keyOf(row) ?? "—",
    (key, { field }) => byId.get(field)?.labelOf(key) ?? key,
  );
}

/**
 * The piles of every level, in the order the criteria give THEM.
 *
 * Sorting a grouped set answers two questions: in which order the rows of each group go, and in
 * which order the groups. By an amount, a group goes by what it adds up to — «the customers who
 * owe the most», not the one with the single biggest invoice. By what does not add up — a name,
 * a date — it goes where its first row does, which is the order the rows already have.
 *
 * So only the criteria in front that add up move a pile: the first one that does not has the
 * last word, since two groups never start at the same row.
 */
export function sortPiles<T extends object>(
  piles: readonly Pile<T>[],
  sort: readonly SortState[] | undefined,
  columns: readonly DataColumn<T>[] | undefined,
  locale?: string,
): readonly Pile<T>[] {
  const byId = new Map(columns?.map((column) => [column.id, column]));
  const adding = (sort ?? []).flatMap((one) => {
    const column = byId.get(one.key);
    return column?.sortable === false ? [] : [{ ...one, column }];
  });
  const last = adding.findIndex(
    ({ column }) => column?.aggregate === undefined || column.numeric !== true,
  );
  const criteria = last === -1 ? adding : adding.slice(0, last);
  if (criteria.length === 0) return piles;
  const inOrder = (level: readonly Pile<T>[]): readonly Pile<T>[] =>
    sortRows(
      level.map((pile) =>
        pile.piles.length === 0 ? pile : { ...pile, piles: inOrder(pile.piles) },
      ),
      criteria,
      (key) => {
        const column = byId.get(key);
        return column === undefined ? undefined : (pile) => pileAggregate(column, pile);
      },
      locale,
    );
  return inOrder(piles);
}

/** What the piles need to become lines. */
export type PileWalk<T> = {
  readonly columns: readonly DataColumn<T>[];
  /** What each level is called, outermost first. Without them, by the header of the column that
   *  answers for the field. */
  readonly levels: readonly Pick<GroupColumn<T>, "label">[] | undefined;
  readonly keyOf: (item: T) => string;
  /** The folded ones, by `pathKey`. */
  readonly folded: ReadonlySet<string>;
  readonly onMore: ((pile: Pile<T>) => void) | undefined;
  readonly paging: PilesPaging<T> | undefined;
};

/** The piles as the body draws them: open ones with what is inside, the deepest with its records
 *  and, when it holds fewer than it counts, its «show more»; a level that holds fewer piles than
 *  it counts ends with its «more groups». */
export function entriesOfPiles<T extends object>(
  piles: readonly Pile<T>[],
  walk: PileWalk<T>,
): TableEntry<T>[] {
  const { columns, levels, keyOf, folded, onMore, paging } = walk;
  const entries: TableEntry<T>[] = [];
  const drawn = new Set<string>();

  const add = (level: readonly Pile<T>[], parent: Pile<T> | null) => {
    for (const pile of level) {
      const path = pathKey(pile.path);
      const open = !folded.has(path);
      entries.push({
        kind: "pile",
        key: keyed("pile", path),
        pile,
        level: levels?.[pile.depth]?.label ?? levelNameOf(pile.field, columns),
        totals: columns.map((column) => pileAggregate(column, pile)),
        open,
      });
      if (!open) continue;
      if (pile.piles.length > 0) {
        add(pile.piles, pile);
        continue;
      }
      for (const item of pile.items) {
        const id = keyOf(item);
        /* A record with two tags is in the groups of both: one record, two lines. */
        entries.push({
          kind: "record",
          key: drawn.has(id) ? keyed(`record${path}`, id) : id,
          id,
          item,
        });
        drawn.add(id);
      }
      const foot = pileFoot(pile, onMore !== undefined);
      if (foot !== null) {
        entries.push({
          kind: "more",
          key: keyed("more", path),
          depth: pile.depth,
          foot,
          of: "rows",
          more: () => onMore?.(pile),
        });
      }
    }
    const foot = pilesFoot(parent, level, paging);
    if (foot !== null) {
      entries.push({
        kind: "more",
        key: keyed("piles", parent === null ? "" : pathKey(parent.path)),
        depth: parent === null ? 0 : parent.depth + 1,
        foot,
        of: "piles",
        more: () => paging?.onMorePiles?.(parent),
      });
    }
  };
  add(piles, null);
  return entries;
}

/* ── Rows, and rows that hang from one another ──────────────────────── */

export function entriesOfRows<T>(
  rows: readonly T[],
  keyOf: (item: T) => string,
): TableEntry<T>[] {
  return rows.map((item) => {
    const id = keyOf(item);
    return { kind: "record", key: id, id, item };
  });
}

/** A tree of records as lines: each open one with what hangs from it, each level in order. */
export function entriesOfTree<T>(
  rows: readonly T[],
  tree: TableTree<T>,
  keyOf: (item: T) => string,
  isOpen: (item: T) => boolean,
  inOrder: (level: readonly T[]) => readonly T[],
): TableEntry<T>[] {
  return treeLines(rows, tree, isOpen, inOrder).map((line): TableEntry<T> => {
    if (line.kind === "row") {
      const id = keyOf(line.row);
      const { depth, holds, open } = line;
      return { kind: "record", key: id, id, item: line.row, branch: { depth, holds, open } };
    }
    const of = keyOf(line.of);
    if (line.kind === "reading") {
      return { kind: "reading", key: keyed("reading", of), depth: line.depth };
    }
    return {
      kind: "more",
      key: keyed("more", of),
      depth: line.depth,
      foot:
        tree.onMore === undefined
          ? { kind: "end", shown: line.shown, count: line.count }
          : { kind: "more", left: line.count - line.shown },
      of: "rows",
      more: () => tree.onMore?.(line.of),
    };
  });
}

/** What React draws nothing for: a row with it has no detail to open. */
export function isNothing(content: ReactNode): boolean {
  return content === null || content === undefined || content === false;
}

/** The lines with what each open record holds right under it: one more line of the sequence,
 *  drawn in the window and measured like any other. */
export function withDetails<T>(
  entries: readonly TableEntry<T>[],
  opened: ReadonlySet<string>,
  detail: (item: T) => ReactNode,
): readonly TableEntry<T>[] {
  if (opened.size === 0) return entries;
  return entries.flatMap((entry): TableEntry<T>[] => {
    if (entry.kind !== "record" || !opened.has(entry.id)) return [entry];
    const content = detail(entry.item);
    return isNothing(content)
      ? [entry]
      : [entry, { kind: "detail", key: keyed("detail", entry.key), of: entry.id, content }];
  });
}

/** How far in a line of depth `depth` starts, over the padding its cell already has. */
export function indentOf(depth: number): { paddingLeft: string } | undefined {
  return depth === 0
    ? undefined
    : { paddingLeft: `calc(var(--spacing-indent) * ${depth} + 0.75rem)` };
}
