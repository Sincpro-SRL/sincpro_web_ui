import {
  type Grouping,
  type Pile,
  pileIsOpen,
  pilesOf,
} from "@sincpro/web-ui/foundations/grouping";

/**
 * THE RULES OF AN EDITABLE TABLE that need no browser: what is drawn and in what order, where a
 * column goes in a stacked card, which lines a section heads, where `Tab` goes from the edge of a
 * row. Apart from
 * `EditableTable.tsx` and without `"use client"`, so a server component — and a test —
 * reads them as plain functions.
 */

/** Where a column goes when the row is drawn as a stacked card (a narrow box).
 *  `trail` sits at the top right, beside the title — a state, the row's buttons. */
export type StackPlace = "title" | "detail" | "amount" | "trail" | "hidden";

/** The lines each section heads: the rows after it up to the next section. Notes do not
 *  cut a section, and are not lines. */
export function sectionLines<T>(
  rows: readonly T[],
  getRowId: (row: T) => string,
  kind: (row: T) => "section" | "note" | null,
): Map<string, T[]> {
  const out = new Map<string, T[]>();
  let current: T[] | null = null;
  for (const row of rows) {
    const found = kind(row);
    if (found === "section") {
      current = [];
      out.set(getRowId(row), current);
    } else if (found === null) current?.push(row);
  }
  return out;
}

/**
 * Where each column goes in the stacked card, defaults resolved: a declared `stack`
 * wins; otherwise the first undeclared column is the title (unless one was declared),
 * the last undeclared numeric one is the amount (unless one was declared), and the rest
 * are detail.
 */
export function stackPlaces(
  columns: readonly { stack?: StackPlace; numeric?: boolean }[],
): StackPlace[] {
  const titleAt = columns.some((column) => column.stack === "title")
    ? -1
    : columns.findIndex((column) => column.stack === undefined);
  const amountAt = columns.some((column) => column.stack === "amount")
    ? -1
    : columns.findLastIndex(
        (column, index) =>
          column.stack === undefined && column.numeric === true && index !== titleAt,
      );
  return columns.map(
    (column, index) =>
      column.stack ??
      (index === titleAt ? "title" : index === amountAt ? "amount" : "detail"),
  );
}

/** Where `Tab` goes from the edge of an edited row: the next or previous row opened, a new
 *  row added, or out of the table the browser's way. */
export type TabTarget = { kind: "row"; id: string } | { kind: "add" } | { kind: "leave" };

/**
 * Where `Tab` past the last control (`next`) or `Shift+Tab` before the first (`prev`) of
 * the edited row `from` goes, over the rows in the order they are drawn.
 *
 * Past the last row it adds one when the table can — unless `from` is itself a row just
 * added and still blank: one more `Tab` there means «I am done», not «another blank line».
 */
export function tabTarget(
  order: readonly string[],
  from: string,
  direction: "next" | "prev",
  { canAdd, blank }: { canAdd: boolean; blank: boolean },
): TabTarget {
  const at = order.indexOf(from);
  if (at === -1) return { kind: "leave" };
  const to = order[direction === "next" ? at + 1 : at - 1];
  if (to !== undefined) return { kind: "row", id: to };
  return direction === "next" && canAdd && !blank ? { kind: "add" } : { kind: "leave" };
}

/** What is drawn, one after another: the band of a group, or a row. */
export type LineEntry<T> =
  | { readonly kind: "pile"; readonly pile: Pile<T> }
  | { readonly kind: "row"; readonly row: T };

/** Groups and rows interleaved, without what is folded. Not grouped, the rows as they are — a
 *  table that does not group pays nothing for being able to. */
export function lineEntries<T>(
  rows: readonly T[],
  grouping: Grouping<T> | undefined,
): readonly LineEntry<T>[] {
  const entryOf = (row: T): LineEntry<T> => ({ kind: "row", row });
  const entriesOf = (pile: Pile<T>): readonly LineEntry<T>[] => {
    const band: LineEntry<T> = { kind: "pile", pile };
    if (!pileIsOpen(pile, grouping)) return [band];
    const inside =
      pile.piles.length > 0 ? pile.piles.flatMap(entriesOf) : pile.items.map(entryOf);
    return [band, ...inside];
  };
  return pilesOf(rows, grouping)?.flatMap(entriesOf) ?? rows.map(entryOf);
}
