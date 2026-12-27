"use client";

import {
  currentCopyLocale,
  fillCopy,
  type UiCopy,
  useUiCopy,
} from "@sincpro/web-ui/foundations/copy";
import { FieldBoundary } from "@sincpro/web-ui/foundations/form";
import {
  pathKey,
  type Pile,
  type PileFoot,
  pileFoot,
  pileItems,
  type PilePage,
  pilePage,
  pilesFoot,
  type PilesPaging,
} from "@sincpro/web-ui/foundations/grouping";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { cn } from "@sincpro/web-ui/foundations/variants";
import { Switch } from "@sincpro/web-ui/primitives/choice/Switch";
import { CellCopy } from "@sincpro/web-ui/primitives/table/CellCopy";
import { CellEditor } from "@sincpro/web-ui/primitives/table/CellEditor";
import {
  arrangeColumns,
  type ColumnLayout,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import { EditRow, firstControl } from "@sincpro/web-ui/primitives/table/EditableTable";
import { levelNameOf } from "@sincpro/web-ui/primitives/table/levels";
import { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
import { PilePager } from "@sincpro/web-ui/primitives/table/PilePager";
import { type RowAction, RowActions } from "@sincpro/web-ui/primitives/table/RowActions";
import { useRowReorder } from "@sincpro/web-ui/primitives/table/rowReorder";
import { useRowWindow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { compareBy, type SortState } from "@sincpro/web-ui/primitives/table/sorting";
import { SelectBox, Table, Td, Th, THead, Tr } from "@sincpro/web-ui/primitives/table/Table";
import {
  type TableTree,
  treeLines,
  treeRows,
} from "@sincpro/web-ui/primitives/table/treeRows";
import {
  type CellPlace,
  useColumnLayout,
} from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { YesNo, type YesNoLook } from "@sincpro/web-ui/primitives/value/YesNo";
import {
  aggregationFns,
  type ColumnDef,
  columnGroupingFeature,
  createColumnHelper,
  createExpandedRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ChevronRight, Plus } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

/* ==================================================================== *
 *  DATATABLE — grouping, sorting and expanding, without writing it ourselves.
 *
 *  The logic comes from `@tanstack/react-table`; the presentation, from our own
 *  primitives. That split is the important decision in this file:
 *
 *      `Table` / `Th` / `Td`   are OURS and are used without this library —
 *                              glancing at invoice lines does not need grouping.
 *      `DataTable`             is the wiring, and it lives in ONE file.
 *
 *  If tomorrow TanStack is not enough —or rewrites its API again, the way it did
 *  from v8 to v9— this file changes and the visual system never finds out.
 *
 *  ── Why we do not write the grouping ourselves ──────────────────────
 *
 *  Because grouping is not splitting an array. It is grouping, aggregating per
 *  column (count, sum, average), keeping the order WITHIN each group, expanding
 *  and collapsing, and making a column sort reorder the groups and not the
 *  loose rows. Each one of those is simple and the six together are a month.
 *
 *  ── The API is OURS, not the library's ──────────────────────────────
 *
 *  `DataColumn` is not `ColumnDef`. The consumer declares what to show and how
 *  to aggregate it; the translation to the library happens here. Exposing
 *  `ColumnDef` would make every screen in the product depend on a TanStack
 *  version, which is exactly what this layer exists to avoid.
 *
 *  ── A new record is written in the list (`create`) ──────────────────
 *
 *  Odoo's editable list: «Add» puts a row at the bottom with a control in each
 *  column that declared an `input`, the focus on the first one, and the record
 *  is written where it will live. The rows that already exist keep their own
 *  way — one cell at a time through `edit` —, so the list does not lose its
 *  selection, its sorting, its grouping or its optional columns, which a table
 *  edited row by row (`EditableTable`) does not have.
 *
 *  The row being written is NOT part of the data: it does not exist yet, so it
 *  is neither sorted nor grouped — it stays at the bottom, where it was asked
 *  for. Its keys are `EditableTable`'s, the same `EditRow`: `Enter` or leaving
 *  the row saves it, `Escape` drops it, a row left untouched is dropped, and
 *  `Tab` past its last control saves it and starts the next one — twenty
 *  records off a paper list without the mouse.
 * ==================================================================== */

/** How a column is aggregated when its rows are pulled together into a group.
 *
 *  **`count` is the default and it is the right one almost always**: summing
 *  identifiers or averaging file sizes produces numbers that look like data and
 *  mean nothing. An aggregate has to be chosen on purpose. */
export type Aggregate = "count" | "sum" | "mean" | "min" | "max" | "unique";

/** The aggregates that are an amount OF the column — a sum of bolivianos is bolivianos — and
 *  so are written the way the column writes its numbers. `count` and `unique` count rows
 *  and values: «Bs. 12,00 rows» would be nonsense. */
const IN_COLUMN_UNITS: ReadonlySet<Aggregate> = new Set(["sum", "mean", "min", "max"]);

/**
 * How the aggregate of a column is written: its `format` when the aggregate is in the
 * column's units, `undefined` (the bare number) otherwise.
 *
 * Exported for the other places that draw `aggregateOf` — the bands of the sheet, the report
 * built from the piles — so the footer and the band never write the same total two ways.
 * Not public.
 */
export function aggregateFormat<T>(
  column: DataColumn<T>,
): ((value: number) => string) | undefined {
  return column.aggregate !== undefined && IN_COLUMN_UNITS.has(column.aggregate)
    ? columnFormat(column)
    : undefined;
}

/** How a number of the column is written: its `format`; else with its `decimals`, every number
 *  with the same — «6.057,10» over «8.370,57», not «6.057,1»; else `undefined`, the locale's. */
export function columnFormat<T>(
  column: DataColumn<T>,
  locale: string = currentCopyLocale(),
): ((value: number) => string) | undefined {
  if (column.format !== undefined) return column.format;
  const digits = column.decimals;
  return digits === undefined
    ? undefined
    : (value) =>
        value.toLocaleString(locale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
}

/**
 * What a pile adds up to under one column: what whoever keeps the data summed (`Pile.totals`),
 * else the column's aggregate over the rows — only when the pile holds ALL of its rows.
 * `null` when the column declared no aggregate or the pile cannot say it.
 *
 * Exported for the sheet's bands, so a pile says the same total in the table and the sheet.
 * Not public.
 */
export function pileAggregate<T extends object>(
  column: DataColumn<T>,
  pile: Pile<T>,
): number | null {
  if (column.aggregate === undefined) return null;
  const told =
    pile.totals?.[column.id] ??
    (column.field === undefined ? undefined : pile.totals?.[column.field]);
  if (told !== undefined) return told;
  const inside = pile.piles.length === 0 ? pile.items : pileItems(pile.piles);
  return inside.length < pile.count ? null : aggregateOf(column, inside);
}

/** An aggregate of a column, written — or the bare number when nothing says how. */
export function aggregateText<T>(column: DataColumn<T>, value: number): string | number {
  const format = aggregateFormat(column);
  return format === undefined ? value : format(value);
}

/** A pile's or the footer's number as the table writes it: «Bs. 185.200,50», «máx 5». Exported
 *  for the presentations without columns, so a pile says the same thing in rows and tiles. */
export function aggregateLabel<T>(copy: UiCopy, column: DataColumn<T>, v: number): string {
  const n = v.toLocaleString(copy.locale);
  /* Raw, a sum of amounts read «78.752,9»: one decimal lost and no currency, under a
     column whose every cell says «Bs. 12.300,00». */
  const format = columnFormat(column, copy.locale);
  const amount = (fallback: string) => (format === undefined ? fallback : format(v));
  switch (column.aggregate ?? "count") {
    case "sum":
      return amount(n);
    case "count":
      return `${n} ${v === 1 ? copy.table.row : copy.table.rows}`;
    case "mean":
      return fillCopy(copy.table.mean, {
        value: amount(v.toLocaleString(copy.locale, { maximumFractionDigits: 2 })),
      });
    case "min":
      return fillCopy(copy.table.min, { value: amount(n) });
    case "max":
      return fillCopy(copy.table.max, { value: amount(n) });
    case "unique":
      return fillCopy(copy.table.distinct, { value: n });
  }
}

function raw(copy: UiCopy, v: string | number | boolean | null): string {
  if (v === null) return "—";
  if (typeof v === "number") return v.toLocaleString(copy.locale);
  if (typeof v === "boolean") return v ? copy.table.yes : copy.table.no;
  return v;
}

/** A boolean drawn by its column's `yesNo`: read, or a control that changes it in place. The
 *  control's press stays in the cell — the row opens its record on a click. */
function drawYesNo<T>(column: DataColumn<T>, row: T, value: boolean): ReactNode {
  const look = column.yesNo?.look ?? "word";
  const toggle = column.yesNo?.onToggle;
  const can = toggle !== undefined && column.yesNo?.when?.(row) !== false;
  if (look !== "checkbox" && look !== "switch") return <YesNo value={value} look={look} />;
  if (!can) return <YesNo value={value} look="check" />;
  return (
    <span className="inline-flex" onClick={(event) => event.stopPropagation()}>
      {look === "checkbox" ? (
        <SelectBox
          label={column.header}
          checked={value}
          onChange={(next) => toggle(row, next)}
        />
      ) : (
        <Switch
          label={column.header}
          checked={value}
          onChange={(next) => toggle(row, next)}
        />
      )}
    </span>
  );
}

/** What a cell draws: its `cell`; without one, how it READS (`text`); only then the raw
 *  value — which is the sort key, «posted» and not «publicada». A boolean reads as yes / no. */
function drawCell<T>(copy: UiCopy, column: DataColumn<T>, row: T): ReactNode {
  if (column.cell !== undefined) return column.cell(row);
  if (column.text !== undefined) return column.text(row);
  const value = column.value(row);
  if (typeof value === "boolean") return drawYesNo(column, row, value);
  /* A number is written the way the column writes its numbers — the same way its footer and
     its piles write them —, so a cell, its pile and the total never disagree on decimals. */
  const format = typeof value === "number" ? columnFormat(column, copy.locale) : undefined;
  return format === undefined ? raw(copy, value) : format(value as number);
}

export interface DataColumn<T> {
  id: string;
  header: string;
  /** Which field of the MODEL this column shows, when it is not named the same as
   *  it: «filas» shows `row_count`. `columnsFromModel` reads it so as not to add
   *  again, raw, a field this column already answers. */
  field?: string;
  /** The raw value: this is what sorting and grouping run on. */
  value: (row: T) => string | number | boolean | null;
  /** How it is drawn. Without this, `text`; without either, the raw value. */
  cell?: (row: T) => ReactNode;
  /** A column of CODES — a SKU, a hash, a key — set in the monospaced face. Numbers do not
   *  need it: they align with tabular figures in the same face as the rest of the row. */
  mono?: boolean;
  /**
   * How the column is READ where it cannot be drawn: the sheet, which is a
   * grid of text and numbers and cannot take a node.
   *
   * Context: without this, the sheet fell back to `value`, which is the SORT key and
   * not what a person reads. The «estado» column of Invoices showed
   * `posted` and `paid` —the contract's values— instead of «publicada» and
   * «pagada», which is what the card next to it in the table says. Two
   * presentations of the same set saying different things.
   */
  text?: (row: T) => string;
  /** Paints the BACKGROUND of the cell, row by row. It is what turns a table
   *  into something you look at: «this amount is out of range», «this value was
   *  imputed by the engine». Returning `undefined` leaves the cell unpainted,
   *  which is the normal case — a table with everything colored highlights
   *  nothing. */
  tone?: (row: T) => Tone | undefined;
  /** How the tone is carried: `fill` paints the cell (the default); `tag` writes the value
   *  as a `Tag` of that tone — a column of STATES («Observado», «Habilitado») — and the sheet
   *  derived from these columns draws it the same way (`SheetColumn.look`). */
  look?: "fill" | "tag";
  /** Why it is painted, on hover. */
  note?: (row: T) => string | undefined;
  numeric?: boolean;
  width?: number;
  aggregate?: Aggregate;
  /**
   * How a number of this column is WRITTEN where the code draws it instead of a row: the
   * footer's aggregate, the total of a band of the sheet, the lines of a report built
   * from the piles. `(n) => money(n)` makes the footer read «Bs. 78.752,90» like the cells
   * above it, and not «78.752,9».
   *
   * Context: the cells already had their way (`cell`), and that way takes a ROW — the
   * footer has no row, only a number. A string and not a node because two of the three
   * places are grids of text: the sheet and the report. Applies to the aggregates in the
   * column's units (`sum`, `mean`, `min`, `max`); a `count` stays a count. Without it,
   * the number in the copy table's locale, as before.
   */
  format?: (value: number) => string;
  /** How many decimals EVERY number of the column is written with — cells, piles, footer —
   *  when it has no `format`: `2` writes «6.057,10» beside «8.370,57», not «6.057,1». */
  decimals?: number;
  sortable?: boolean;
  /** Odoo: fields without `optional` cannot leave the view. When true, the
   *  column appears in the columns submenu and can be hidden. */
  optional?: boolean;
  /** Odoo `optional="hide"`: start off. Only with `optional`. */
  defaultHidden?: boolean;
  /**
   * Edit this cell IN the list, through a small popover anchored to it: the salesperson of
   * an invoice, its due date, its stage. The cell becomes a button (with a pencil on hover
   * and focus) and `render` draws the editor inside the popover.
   *
   * Context: one function and not a kind of editor, because the editor is the system's own
   * control — a `Picker`, a `Calendar`, a `Select` — written by whoever knows the field.
   * The editor commits with its own gesture and then calls `done`, which closes the popover
   * and returns the focus to the cell. Escape and a click outside close without committing.
   * Do not draw links in an editable column: the cell is already a button.
   */
  edit?: {
    render: (row: T, done: () => void) => ReactNode;
    /** Which rows can be changed — a paid invoice cannot. All of them by default. */
    when?: (row: T) => boolean;
  };
  /** The control of this column in the row of a NEW record (`DataTable`'s `create`).
   *  The same contract as `EditableTable`'s `edit`: `set` replaces the draft. Give it an
   *  `aria-label` — a cell has no `Field` to name it. Without it the column stays
   *  empty in that row: a computed amount, a sequence the backend assigns. */
  input?: (draft: T, set: (next: T) => void) => ReactNode;
  /** The copy button of the cells (`CellCopy`): on by default, copying what the cell shows.
   *  A function copies what it returns for the row instead; `false` removes it from this
   *  column — a column of tags or of buttons has nothing worth pasting. */
  copy?: false | ((row: T) => string);
  /** A yes/no column (its `value` a boolean): how it reads — `check`, `icon`, `word` (the
   *  default, see `YesNo`) — or, with `onToggle`, a `checkbox` or a `switch` that changes it
   *  from the list without opening the record. */
  yesNo?: YesNoColumn<T>;
}

/** How a yes/no column reads, and whether it is changed from the list. */
export type YesNoColumn<T> = {
  look?: YesNoLook | "checkbox" | "switch";
  /** Changes the row's value. Without it a checkbox or a switch reads as `check`: a control
   *  that cannot be pressed is a promise the cell does not keep. */
  onToggle?: (row: T, next: boolean) => void;
  /** Which rows can be changed — a closed course's enrolment cannot. All of them by default. */
  when?: (row: T) => boolean;
};

/** Writing a new record in the list. See the file's header. */
export type DataTableCreate<T> = {
  /** The record being written, or `null` when there is none. */
  draft: T | null;
  /** «Add» was asked for: the consumer sets a blank `draft`. */
  onStart: () => void;
  onChange: (next: T) => void;
  /** `Enter`, leaving the row after writing in it, or `Tab` past its last control. The
   *  consumer validates and saves, and sets `draft` back to `null` — or keeps it, to
   *  say what is missing. */
  onCommit: (draft: T) => void;
  /** `Escape`, or leaving the row without having written anything. */
  onCancel: () => void;
  /** The «add» under the table. Defaults to the copy table's. */
  label?: string;
};

/* The features are declared once. In v9 they are opt-in: asking only for what
   is used is what keeps the bundle down to what is actually needed. */
const FEATURES = tableFeatures({
  rowSortingFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  // `rowAggregationFeature` is what enables `aggregationFn` on a column.
  // Without it, grouping pulls rows together but each column does not know what
  // to show in the group row — which is half of the reason for grouping.
  rowAggregationFeature,
  sortedRowModel: createSortedRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortFns,
  aggregationFns,
});

/**
 * The aggregate of a column over a set of rows.
 *
 * It lives outside the component because three places ask for it: the table's
 * foot, a pile's band in the sheet, and the line of a report built
 * from the piles. Three implementations of «how much does this add up to» means
 * the foot says one number and the pile another.
 *
 * `null` when the column declared no aggregate, is not numeric, or there is no
 * number to add — which is not the same as adding zero.
 */
export function aggregateOf<T extends object>(
  column: DataColumn<T>,
  rows: readonly T[],
): number | null {
  if (column.aggregate === undefined || column.numeric !== true) return null;
  const numbers = rows
    .map((row) => column.value(row))
    .filter((value): value is number => typeof value === "number");
  if (numbers.length === 0) return null;
  switch (column.aggregate) {
    case "sum":
      return numbers.reduce((a, b) => a + b, 0);
    case "mean":
      return numbers.reduce((a, b) => a + b, 0) / numbers.length;
    case "min":
      return Math.min(...numbers);
    case "max":
      return Math.max(...numbers);
    case "unique":
      return new Set(numbers).size;
    default:
      return numbers.length;
  }
}

/**
 * ONE LEVEL, as a table needs it.
 *
 * The identity is the LEVEL's and not the field's: one `registered_at`
 * set by month and by day makes two cuts, and with the field's name they would be the
 * same one repeated. `keyOf` gives the engine's key —the same one the other
 * presentations build, so what is folded holds for all— and `labelOf` reads it in the
 * active language.
 */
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

/** A group grouped from the rows in hand, chosen by its rows: all of them, some, or none. */
function pileOfRows(
  ids: readonly string[],
  selected: ReadonlySet<string>,
  onSelectedChange: (next: Set<string>) => void,
): { state: boolean | "some"; toggle: () => void } {
  const chosen = ids.filter((id) => selected.has(id)).length;
  const state = chosen === 0 ? false : chosen === ids.length ? true : "some";
  return {
    state,
    toggle: () => {
      const next = new Set(selected);
      for (const id of ids) {
        if (state === true) next.delete(id);
        else next.add(id);
      }
      onSelectedChange(next);
    },
  };
}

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

/** One line of the body, whoever grouped the set: a pile's header, a record, or the
 *  «show more» under a pile that holds fewer records than it counts — or after a level that
 *  holds fewer piles than it counts («Ver 50 grupos más»). */
type Entry<T> =
  | {
      kind: "pile";
      id: string;
      depth: number;
      /** Which field cut this pile — with several levels a bare «2026-09» is ambiguous. */
      level: string | undefined;
      label: string;
      count: number;
      detail: string | undefined;
      /** What each column adds up to in the pile, column by column (`null` = nothing to say). */
      totals: readonly (number | null)[];
      open: boolean;
      toggle: (() => void) | undefined;
      /** Its pager, when it is open and pages a page at a time: «51–100 / 2.328 ‹ ›». */
      page: PilePage | null;
      /** The check that chooses it whole, when the table can choose groups. */
      choice: { state: boolean | "some"; toggle: () => void } | undefined;
    }
  | {
      kind: "row";
      id: string;
      item: T;
      branch?: { depth: number; holds: boolean; open: boolean };
    }
  /** What an open row of a tree holds is on its way. */
  | { kind: "reading"; id: string; depth: number }
  /** What an open row holds, right under it. */
  | { kind: "detail"; id: string; of: string; content: ReactNode }
  | {
      kind: "more";
      id: string;
      depth: number;
      foot: PileFoot;
      of: "rows" | "piles";
      more: () => void;
    };

type PileWalk<T> = {
  columns: readonly DataColumn<T>[];
  keyOf: (item: T) => string;
  collapsed: readonly string[] | undefined;
  onToggle: ((key: string) => void) | undefined;
  onMore: ((pile: Pile<T>) => void) | undefined;
  onPage: ((pile: Pile<T>, step: 1 | -1) => void) | undefined;
  paging: PilesPaging<T> | undefined;
  choice: PileChoice | undefined;
};

/** The piles someone else counted, as the body draws them: open ones with what is inside,
 *  the deepest with its records and, when it holds fewer than it counts, its «show more»;
 *  a level that holds fewer piles than it counts ends with its «more groups». */
function entriesOfPiles<T extends object>(
  piles: readonly Pile<T>[],
  walk: PileWalk<T>,
  parent: Pile<T> | null = null,
): Entry<T>[] {
  const { columns, keyOf, collapsed, onToggle, onMore, onPage, paging, choice } = walk;
  const level = piles.flatMap((pile): Entry<T>[] => {
    const key = pathKey(pile.path);
    const open = collapsed?.includes(key) !== true;
    const head: Entry<T> = {
      kind: "pile",
      id: `\u0000pile${key}`,
      depth: pile.depth,
      level: levelNameOf(pile.field, columns),
      label: pile.label,
      count: pile.count,
      detail: pile.detail,
      totals: columns.map((column) => pileAggregate(column, pile)),
      open,
      toggle: onToggle === undefined ? undefined : () => onToggle(key),
      page: open ? pilePage(pile, onPage) : null,
      choice:
        choice === undefined
          ? undefined
          : { state: choice.state(key), toggle: () => choice.toggle(key) },
    };
    if (!open) return [head];
    if (pile.piles.length > 0) return [head, ...entriesOfPiles(pile.piles, walk, pile)];
    const foot = pileFoot(pile, onMore !== undefined);
    return [
      head,
      ...pile.items.map((item): Entry<T> => ({ kind: "row", id: keyOf(item), item })),
      ...(foot === null
        ? []
        : [
            {
              kind: "more" as const,
              id: `\u0000more${key}`,
              depth: pile.depth,
              foot,
              of: "rows" as const,
              more: () => onMore?.(pile),
            },
          ]),
    ];
  });
  const foot = pilesFoot(parent, piles, paging);
  if (foot === null) return level;
  return [
    ...level,
    {
      kind: "more",
      id: `\u0000piles${parent === null ? "" : pathKey(parent.path)}`,
      depth: parent === null ? 0 : parent.depth + 1,
      foot,
      of: "piles",
      more: () => paging?.onMorePiles?.(parent),
    },
  ];
}

export function DataTable<T extends object>({
  data,
  columns: declared,
  columnLayout,
  onColumnLayoutChange,
  getRowId,
  sort,
  onSortChange,
  levels,
  selected,
  onSelectedChange,
  height,
  onRowClick,
  rowActions,
  totals = false,
  collapsed,
  onGroupToggle,
  piles,
  onMore,
  onPage,
  pilesCount,
  morePiles,
  onMorePiles,
  pileChoice,
  create,
  copyable = true,
  onReorder,
  detail,
  tree,
}: {
  data: readonly T[];
  columns: readonly DataColumn<T>[];
  /** How the person left the columns: their order, their widths and which ones stay at the
   *  left while the rest scrolls. A value the application keeps, with the saved view. */
  columnLayout?: ColumnLayout;
  /** The person changed a width, dragging the edge of a header (a double click gives it back
   *  to its content). With it the edges can be dragged; the order and the pins are changed in
   *  the columns panel (`ColumnsMenu`), which hands over the same value. */
  onColumnLayoutChange?: (next: ColumnLayout) => void;
  getRowId: (row: T) => string;
  /** The order, outermost first: the second criterion decides only between rows the first
   *  leaves equal. Empty or absent is «as they came». */
  sort?: readonly SortState[];
  onSortChange?: (next: SortState[]) => void;
  /**
   * The LEVELS the set is split by, from the outside in. Empty or absent
   * means «not grouped».
   *
   * Several, because grouping is not one question: «by customer and then by
   * month» is a tree and not a list of piles. The order IS the hierarchy.
   */
  levels?: readonly GroupColumn<T>[];
  selected?: ReadonlySet<string>;
  onSelectedChange?: (next: Set<string>) => void;
  height?: number;
  onRowClick?: (row: T) => void;
  /** What you do to ONE row without going into it. They are drawn hidden and
   *  show up on the hovered row — see `RowActions.tsx`. */
  rowActions?: (row: T) => readonly RowAction[];
  /** The footer with the aggregate of every column that declared one.
   *
   *  Context: up to now the aggregate only existed INSIDE a group, so an
   *  ungrouped table had no way to say how much it adds up to — and «how much
   *  does it add up to» is the question that makes a table of amounts a report
   *  and not a list. It stays pinned at the bottom: in a four-hundred-row table,
   *  a total you have to scroll to is a total nobody sees. */
  totals?: boolean;
  /** Group keys that are closed. Same keys as `ListGroup.collapsed`, so the
   *  table does not reopen what rows just folded. */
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
  /** Turns an open pile's page (`1` next, `-1` before): its header then carries a pager —
   *  see `Grouping.onPage`. «Ver N más» stays under the pile. */
  onPage?: (pile: Pile<T>, step: 1 | -1) => void;
  /** How many piles the first level holds over the whole set, when `piles` is its first
   *  page — see `Grouping.pilesCount`. The levels below say theirs in `Pile.pilesCount`. */
  pilesCount?: number;
  /** What the next «more groups» brings at the first level: `false` = no next page. */
  morePiles?: number | false;
  /** Asks for the next page of piles under `parent` (`null` = the first level). */
  onMorePiles?: (parent: Pile<T> | null) => void;
  /** A check on each group's band that chooses the group whole. See `PileChoice`. */
  pileChoice?: PileChoice;
  /** Write a new record as a row of the list. See the file's header. */
  create?: DataTableCreate<T>;
  /** The cells' copy buttons, on by default. `false` takes them off the whole table; a
   *  column turns its own off with `copy: false`. */
  copyable?: boolean;
  /**
   * The records are in an order a person sets by hand (a `sequence`): a grip at the start of
   * each row drags it, Alt + ↑ / ↓ moves it — `EditableTable`'s, the same `useRowReorder`.
   * `before` is the row it lands in front of, `null` the end: one move, true on a page too.
   *
   * Off while grouped (the piles decide the order) and while sorted by a column (a row
   * dropped would jump back to where the sort puts it): the order shown has to be the one
   * being changed.
   */
  onReorder?: (id: string, before: string | null) => void;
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
}) {
  const copy = useUiCopy();
  const columns = useMemo(
    () => arrangeColumns(declared, columnLayout),
    [declared, columnLayout],
  );
  const detailsId = useId();
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const toggleDetail = (id: string) =>
    setOpened((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const draft = create?.draft ?? null;
  const draftRow = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  /* Whether anything was written in the draft: leaving a blank one drops it. */
  const touched = useRef(false);
  const writing = draft !== null;
  /* Each «add» is a session. With `Tab` the next draft replaces the saved one without
     ever being `null`, so `writing` alone would not say a new record began. */
  const [session, setSession] = useState(0);
  /* «add» is hidden while writing: the focus goes back to it once it is there again. */
  const backToAdd = useRef(false);
  const start = () => {
    setSession((n) => n + 1);
    create?.onStart();
  };
  /* A draft that appears takes the focus on its first control — «add» is a request to
     write, not to look for where to. */
  useEffect(() => {
    if (!writing) {
      if (backToAdd.current) addButton.current?.focus();
      backToAdd.current = false;
      return;
    }
    touched.current = false;
    const node = draftRow.current;
    if (node !== null) (firstControl(node) ?? node).focus();
  }, [writing, session]);
  const saveDraft = (refocus: boolean) => {
    if (create === undefined || draft === null) return;
    backToAdd.current = refocus;
    if (touched.current) create.onCommit(draft);
    else create.onCancel();
  };
  // In v9 the helper is bound to the features AND to the data type: that is what
  // makes the compiler know about `enableGrouping` only if we ask for the
  // feature.
  const helper = useMemo(() => createColumnHelper<typeof FEATURES, T>(), []);

  const defs = useMemo(
    () => [
      ...columns.map((c) =>
        helper.accessor((row) => c.value(row), {
          id: c.id,
          header: c.header,
          enableSorting: c.sortable !== false,
          /* No column groups. What splits the set are the LEVELS, and
             each one comes in as a column of its own —below— that exists only for
             that: nobody draws it and nobody sorts it. */
          enableGrouping: false,
          aggregationFn: c.aggregate ?? "count",
        }),
      ),
      /* One column per LEVEL, not per field. It is the only way for «by month and
         inside it by day» to be two cuts: with the column's id, the two levels
         of `registered_at` were the same id repeated, and one id cannot be
         grouped twice.

         And the key is set by the level, not the column: `value` is the SORT
         key —for a date, the milliseconds— and grouping by it leaves one
         pile per instant, with «1789294903895» as its label. Here goes the same
         key the other five presentations build, so the table's piles
         are THE SAME ones and what is folded holds for all. */
      ...(levels ?? []).map((level) =>
        helper.accessor((row) => level.keyOf(row), {
          id: level.id,
          header: level.label,
          enableSorting: false,
          enableGrouping: true,
        }),
      ),
    ],
    [columns, helper, levels],
  ) as unknown as ColumnDef<typeof FEATURES, T, unknown>[];
  /* The assertion, and why it is safe: `ColumnDef` is INVARIANT in its value
     type (`in out TValue`), so an array of columns with concrete values is not
     assignable to the one of `unknown` even though each one on its own is. The
     library solves this with `helper.columns([...])`, which needs a literal
     tuple — and here the columns come out of a `map` over what the consumer
     declared, which is not literal.

     It is safe because that value is only used by the library to sort and
     group; it is never read with its type from our side. What gets drawn comes
     from `c.cell(row)` or from `c.value(row)`, both typed against `T`. */

  const table = useTable({
    features: FEATURES,
    data,
    columns: defs,
    getRowId: (row) => getRowId(row),
    state: {
      sorting: (sort ?? []).map((one) => ({ id: one.key, desc: one.direction === "desc" })),
      /* Counted elsewhere, the tree comes made: grouping the page again would undo it. */
      grouping: piles === undefined ? (levels ?? []).map((level) => level.id) : [],
    },
    // Groups start open: grouping and then having to open each group is two
    // gestures for what the user asked for in one.
    initialState: { expanded: true },
  });

  const rows = table.getRowModel().rows;

  const grouped = piles !== undefined || (levels ?? []).length > 0;
  const branches = grouped ? undefined : tree;
  const [ownOpen, setOwnOpen] = useState<ReadonlySet<string>>(
    () => tree?.defaultOpen ?? new Set(),
  );
  const openRows = branches?.open ?? ownOpen;
  const toggleBranch = (row: T) => {
    const id = getRowId(row);
    const next = new Set(openRows);
    const opening = !next.delete(id);
    if (opening) next.add(id);
    setOwnOpen(next);
    branches?.onOpenChange?.(next, { row, open: opening });
  };
  /* As DECLARED: a balance the person moved to the front does not carry the arrows — and with
     that column hidden, the first one drawn does, or nothing could be opened. */
  const wanted = branches?.column ?? declared[0]?.id;
  const branchColumn = (columns.find((one) => one.id === wanted) ?? columns[0])?.id;
  /* The first level comes sorted by the table; the ones below, by the same criteria. */
  const inOrder =
    (sort ?? []).length === 0
      ? (level: readonly T[]) => level
      : (level: readonly T[]) => {
          const byColumn = compareBy<T>(sort ?? [], (key) => {
            const column = columns.find((one) => one.id === key);
            return column === undefined
              ? undefined
              : (row) => {
                  const value = column.value(row);
                  return typeof value === "boolean" ? Number(value) : value;
                };
          });
          return [...level].sort(byColumn);
        };

  /**
   * The PATH of a row: the values of every group it hangs from, outermost
   * first.
   *
   * The identity of a pile is its route and not its value, because with several
   * levels two piles can be called the same — «2026-09» inside «Ferretería Sur» and
   * «2026-09» inside «Distribuidora Andina» are different piles, and folding one must not
   * fold the other. It walks up because that is where TanStack keeps the
   * ancestry; a leaf contributes nothing, since `groupingColumnId` is only set
   * on grouped rows.
   */
  function pathOf(row: (typeof rows)[number]): string[] {
    const path: string[] = [];
    let node: typeof row | undefined = row;
    while (node !== undefined) {
      const columnId = node.groupingColumnId;
      if (columnId !== undefined && columnId !== null) {
        path.unshift(String(node.getGroupingValue(columnId) ?? "—"));
      }
      node = node.getParentRow();
    }
    return path;
  }

  /* TanStack keeps every leaf in the model when `expanded: true`. Folding is
     ours: the same path keys as the rows presentation, so switching present
     does not reopen a group.

     It checks EVERY ancestor and not just the parent. With one level they were
     the same thing; with several, folding the outer pile has to take the inner
     ones with it — otherwise closing «Ferretería Sur» leaves its months on screen,
     orphaned under a header that says it is closed. */
  const shown =
    collapsed === undefined
      ? rows
      : rows.filter((row) => {
          let node = row.getParentRow();
          while (node !== undefined) {
            if (collapsed.includes(pathKey(pathOf(node)))) return false;
            node = node.getParentRow();
          }
          return true;
        });

  /* ONE sequence for the body, whoever grouped: the piles counted elsewhere, or the tree
     TanStack built from the page. Before, the table only knew the second — grouped on the
     server, a list said «187» in rows and «12» in the table. */
  const listed: readonly Entry<T>[] =
    branches !== undefined
      ? treeLines(data, branches, (row) => openRows.has(getRowId(row)), inOrder).map(
          (line): Entry<T> =>
            line.kind === "row"
              ? { kind: "row", id: getRowId(line.row), item: line.row, branch: line }
              : line.kind === "reading"
                ? {
                    kind: "reading",
                    id: `\u0000reading${getRowId(line.of)}`,
                    depth: line.depth,
                  }
                : {
                    kind: "more",
                    id: `\u0000more${getRowId(line.of)}`,
                    depth: line.depth,
                    foot:
                      branches.onMore === undefined
                        ? { kind: "end", shown: line.shown, count: line.count }
                        : { kind: "more", left: line.count - line.shown },
                    of: "rows",
                    more: () => branches.onMore?.(line.of),
                  },
        )
      : piles !== undefined
        ? entriesOfPiles(piles, {
            columns,
            keyOf: getRowId,
            collapsed,
            onToggle: onGroupToggle,
            onMore,
            onPage,
            choice: pileChoice,
            paging: {
              ...(pilesCount === undefined ? {} : { pilesCount }),
              ...(morePiles === undefined ? {} : { morePiles }),
              ...(onMorePiles === undefined ? {} : { onMorePiles }),
            },
          })
        : shown.map((row): Entry<T> => {
            if (row.subRows.length === 0)
              return { kind: "row", id: row.id, item: row.original };
            const path = pathOf(row);
            const key = pathKey(path);
            const depth = path.length - 1;
            const level = levels?.find((one) => one.id === row.groupingColumnId);
            /* The rows INSIDE, not the subgroups: `subRows` of a pile with levels below are the
             piles of the next level. */
            const inside = row
              .getLeafRows()
              .filter((leaf) => leaf.subRows.length === 0)
              .map((leaf) => leaf.original);
            /* The pile's KEY —the engine's— and the label, which the level sets: they are two
             texts and only the second changes with the language. */
            const value = path[depth] ?? key;
            return {
              kind: "pile",
              id: row.id,
              depth,
              level: level?.label,
              label: level === undefined ? value : level.labelOf(value),
              /* Counting the subgroups said «2» where there are forty rows. */
              count: inside.length,
              detail: undefined,
              totals: columns.map((column) => aggregateOf(column, inside)),
              open: collapsed === undefined ? row.getIsExpanded() : !collapsed.includes(key),
              toggle: () =>
                onGroupToggle === undefined ? row.toggleExpanded() : onGroupToggle(key),
              // Grouped from the page in hand: every row of the pile is here, nothing to page.
              page: null,
              // …and every row is in hand to choose: the group is its rows.
              choice:
                selected === undefined || onSelectedChange === undefined
                  ? undefined
                  : pileOfRows(
                      inside.map((item) => getRowId(item)),
                      selected,
                      onSelectedChange,
                    ),
            };
          });
  /* An open row's detail is one more row of the sequence: windowed and measured like any. */
  const entries: readonly Entry<T>[] =
    detail === undefined || opened.size === 0
      ? listed
      : listed.flatMap((entry): Entry<T>[] => {
          if (entry.kind !== "row" || !opened.has(entry.id)) return [entry];
          const content = detail(entry.item);
          if (isNothing(content)) return [entry];
          return [
            entry,
            { kind: "detail", id: `${entry.id}\u0000detail`, of: entry.id, content },
          ];
        });
  const selecting = onSelectedChange !== undefined;
  const reorder = useRowReorder({
    order: entries.flatMap((entry) => (entry.kind === "row" ? [entry.id] : [])),
    onReorder,
    enabled: !grouped && branches === undefined && (sort ?? []).length === 0,
  });
  /* The cells before the first column: the grip, the check, the arrow of the detail. */
  const lead = (selecting ? 1 : 0) + (reorder.on ? 1 : 0) + (detail === undefined ? 0 : 1);
  const width = lead + columns.length + (rowActions === undefined ? 0 : 1);
  const drawn = useColumnLayout({
    columns,
    lead,
    layout: columnLayout,
    onLayoutChange: onColumnLayoutChange,
  });
  const gripPlace = drawn.lead(0);
  const checkPlace = drawn.lead(reorder.on ? 1 : 0);
  const arrowPlace = drawn.lead(lead - 1);

  /* Past a few hundred rows only the ones in view are drawn — see `rowWindow.tsx`. It
     windows what is DRAWN, pile headers included and folded rows left out: that is the
     sequence a person scrolls through. */
  const view = useRowWindow({
    count: entries.length,
    getKey: (i) => entries[i]?.id ?? String(i),
  });

  /* Every record the selection can reach — folded ones included: «select all» over a
     grouped list means all of them, not the ones whose pile happens to be open. */
  const leaves = useMemo(
    () =>
      piles !== undefined
        ? pileItems(piles).map(getRowId)
        : branches !== undefined
          ? treeRows(data, branches.childrenOf).map(getRowId)
          : rows.filter((r) => r.subRows.length === 0).map((r) => r.id),
    [piles, rows, getRowId, branches, data],
  );

  /* The aggregates are computed by the component and not by TanStack: its
     `aggregationFn` lives in the GROUP model, and a footer exists precisely when
     there are no groups. */
  const footer = useMemo(
    () => (totals ? columns.map((c) => aggregateOf(c, data)) : null),
    [totals, columns, data],
  );
  /* A pile's row is split where the numbers start: its name spans the columns up to the
     first one that sums, and from there each column says what the pile adds up to UNDER
     itself — Odoo's grouped list. With no column that sums, the name spans the row. */
  const firstSum = columns.findIndex((c) => c.aggregate !== undefined && c.numeric === true);
  const labelSpan = firstSum < 0 ? width : Math.max(1, lead + firstSum);
  const sumsFrom = firstSum < 0 ? columns.length : labelSpan - lead;
  const all = leaves.length > 0 && leaves.every((id) => selected?.has(id) === true);
  const some = leaves.some((id) => selected?.has(id) === true);

  function toggle(id: string, on: boolean) {
    const n = new Set(selected ?? []);
    if (on) n.add(id);
    else n.delete(id);
    onSelectedChange?.(n);
  }

  const lines = (
    <Table
      height={height}
      rowCount={
        view.on ? 1 + entries.length + (draft === null ? 0 : 1) + (totals ? 1 : 0) : undefined
      }
    >
      <THead rowIndex={view.on ? 1 : undefined}>
        {/* The grip's column carries no label, like the actions': it is a handle, not data. */}
        {reorder.on ? <HeadBlank place={gripPlace} /> : null}
        {selecting ? (
          <Th width={36} place={checkPlace}>
            <SelectBox
              label={copy.selection.all}
              checked={all}
              indeterminate={some}
              onChange={(v) => onSelectedChange?.(v ? new Set(leaves) : new Set())}
            />
          </Th>
        ) : null}
        {detail === undefined ? null : <HeadBlank place={arrowPlace} />}
        {columns.map((c, index) => (
          <Th
            key={c.id}
            sortKey={c.sortable === false ? undefined : c.id}
            sort={sort}
            onSort={onSortChange}
            numeric={c.numeric}
            width={c.width}
            place={drawn.column(index, true)}
            handle={drawn.handle(index)}
          >
            {c.header}
          </Th>
        ))}
        {/* The actions column carries no label: naming a column that is empty
            until the pointer arrives is labelling the void. */}
        {rowActions === undefined ? null : (
          <td className="w-px border-b border-line-strong" />
        )}
      </THead>

      <tbody ref={view.body.ref} {...reorder.body}>
        {/* ONE flat list of keyed rows: arrays nested per slot would be matched by
            POSITION, and every scroll would remount every row — focus and open editors
            with it. */}
        {view.rows.flatMap((slot, at) => {
          const entry = entries[slot.index];
          if (entry === undefined) return [];
          const windowed = view.windowed(slot.index);
          /* What is not drawn between the previous drawn row and this one: the rows
             above the view before the first, and the gap before a row kept only because
             it has the focus. */
          const gap = view.pad(
            at === 0 ? 0 : view.rows[at - 1]!.end,
            slot.start,
            width,
            `\u0000pad${slot.index}`,
          );
          const indent =
            entry.kind === "row" || entry.kind === "detail" || entry.depth === 0
              ? undefined
              : { paddingLeft: `calc(var(--spacing-indent) * ${entry.depth} + 0.75rem)` };

          if (entry.kind === "pile") {
            const head = (
              <>
                {entry.toggle === undefined ? null : (
                  <ChevronRight
                    className={`size-(--size-icon-sm) text-muted transition-transform duration-(--duration-instant) ${
                      entry.open ? "rotate-90" : ""
                    }`}
                    strokeWidth={2}
                    aria-hidden
                  />
                )}
                {entry.level === undefined ? null : (
                  <span className="text-micro font-normal text-muted">{entry.level}</span>
                )}
                <span>{entry.label}</span>
                <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro tabular-nums text-muted">
                  {entry.count.toLocaleString(copy.locale)}
                </span>
                {entry.detail === undefined ? null : (
                  <span className="text-micro font-normal tabular-nums text-muted">
                    {entry.detail}
                  </span>
                )}
              </>
            );
            return [
              gap,
              /* The pile's row: it spans the whole width, says which value it groups by
                 and how many are inside — what makes it useful without opening it. */
              <tr
                key={entry.id}
                {...windowed}
                data-ui="table.pile"
                /* The whole band opens the pile, not only its words: the button is what the
                   keyboard reaches, the row is what the pointer aims at. */
                onClick={entry.toggle}
                className={
                  entry.toggle === undefined ? undefined : "group/pile cursor-pointer"
                }
              >
                <td
                  colSpan={labelSpan}
                  className={`px-3 py-1.5 whitespace-nowrap ${PILE_CELL}`}
                  style={indent}
                >
                  <span className="flex items-center justify-between gap-3">
                    {/* The check and the name, on the left together; the pager on the right. */}
                    <span
                      className={cn(
                        "inline-flex min-w-0 items-center gap-2",
                        drawn.pins && "sticky left-3",
                      )}
                    >
                      {entry.choice === undefined ? null : (
                        <SelectBox
                          label={fillCopy(copy.selection.pile, { name: entry.label })}
                          checked={entry.choice.state === true}
                          indeterminate={entry.choice.state === "some"}
                          onChange={entry.choice.toggle}
                        />
                      )}
                      {entry.toggle === undefined ? (
                        <span className="inline-flex items-center gap-1.5 text-meta font-medium text-ink">
                          {head}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            entry.toggle?.();
                          }}
                          aria-expanded={entry.open}
                          className="inline-flex items-center gap-1.5 rounded-control text-meta font-medium text-ink transition-colors duration-(--duration-instant) group-hover/pile:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                        >
                          {head}
                        </button>
                      )}
                    </span>
                    {/* Odoo's pager on the open pile's line: which rows, and the page around. */}
                    {entry.page === null ? null : <PilePager page={entry.page} />}
                  </span>
                </td>
                {columns.slice(sumsFrom).map((c, i) => {
                  const value = entry.totals[sumsFrom + i] ?? null;
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-1.5 text-meta font-semibold tabular-nums whitespace-nowrap text-ink ${PILE_CELL} ${
                        c.numeric === true ? "text-right" : ""
                      }`}
                    >
                      {value === null ? null : aggregateLabel(copy, c, value)}
                    </td>
                  );
                })}
                {firstSum < 0 || rowActions === undefined ? null : (
                  <td className={PILE_CELL} />
                )}
              </tr>,
            ];
          }

          if (entry.kind === "more") {
            return [
              gap,
              <tr key={entry.id} {...windowed}>
                <td colSpan={width} className="border-b border-line px-3 py-1" style={indent}>
                  <PileFootLine foot={entry.foot} onMore={entry.more} of={entry.of} />
                </td>
              </tr>,
            ];
          }

          if (entry.kind === "detail") {
            return [
              gap,
              <tr key={entry.id} {...windowed} id={`${detailsId}${entry.of}`}>
                {/* Under the first column, not under the arrow: it reads as its row's. */}
                <td colSpan={lead} className="border-b border-line bg-ground" />
                <td
                  colSpan={width - lead}
                  className="border-b border-line bg-ground px-3 py-3"
                >
                  {entry.content}
                </td>
              </tr>,
            ];
          }

          if (entry.kind === "reading") {
            return [
              gap,
              <tr key={entry.id} {...windowed}>
                <td
                  colSpan={width}
                  className="border-b border-line px-3 py-1.5 text-meta text-muted"
                  style={indent}
                >
                  <span role="status">{copy.failed.loading}</span>
                </td>
              </tr>,
            ];
          }

          const original = entry.item;
          const id = entry.id;
          return [
            gap,
            <Tr
              key={id}
              windowed={windowed}
              selected={selected?.has(id) === true}
              onClick={
                onRowClick === undefined
                  ? undefined
                  : (event) => {
                      /* For React, a window opened from a cell is inside the row. */
                      if (event.currentTarget.contains(event.target as Node))
                        onRowClick(original);
                    }
              }
              rowId={reorder.on ? id : undefined}
              line={reorder.on ? reorder.line(id) : undefined}
            >
              {reorder.on ? (
                <Td fit place={gripPlace}>
                  {reorder.grip(id)}
                </Td>
              ) : null}
              {selecting ? (
                <Td place={checkPlace}>
                  <SelectBox
                    label={copy.selection.row}
                    checked={selected?.has(id) === true}
                    onChange={(v) => toggle(id, v)}
                  />
                </Td>
              ) : null}
              {detail === undefined ? null : (
                <Td fit place={arrowPlace}>
                  {isNothing(detail(original)) ? null : (
                    <DetailToggle
                      open={opened.has(id)}
                      controls={`${detailsId}${id}`}
                      onToggle={() => toggleDetail(id)}
                    />
                  )}
                </Td>
              )}
              {columns.map((c, index) => {
                const t = c.tone?.(original);
                const n = c.note?.(original);
                const edit = c.edit?.when?.(original) === false ? undefined : c.edit;
                const asTag = c.look === "tag" && t !== undefined;
                const value = drawCell(copy, c, original);
                const content = asTag ? <Tag tone={t}>{value}</Tag> : value;
                const shown =
                  edit !== undefined ? (
                    <CellEditor
                      label={fillCopy(copy.inlineEdit.editCell, { column: c.header })}
                      numeric={c.numeric === true}
                      editor={(done) => edit.render(original, done)}
                    >
                      {content}
                    </CellEditor>
                  ) : copyable && c.copy !== false ? (
                    <CellCopy
                      header={c.header}
                      numeric={c.numeric === true}
                      value={c.copy === undefined ? undefined : c.copy(original)}
                    >
                      {content}
                    </CellCopy>
                  ) : (
                    content
                  );
                return (
                  <Td
                    key={c.id}
                    numeric={c.numeric}
                    mono={c.mono === true}
                    tone={t === undefined || asTag ? undefined : t}
                    title={n}
                    place={drawn.column(index)}
                  >
                    {entry.branch === undefined || c.id !== branchColumn ? (
                      shown
                    ) : (
                      <Branch branch={entry.branch} onToggle={() => toggleBranch(original)}>
                        {shown}
                      </Branch>
                    )}
                  </Td>
                );
              })}
              {rowActions === undefined ? null : (
                <RowActions
                  actions={rowActions(original)}
                  rowOpens={onRowClick !== undefined}
                />
              )}
            </Tr>,
          ];
        })}
        {view.tail(width)}
        {create === undefined || draft === null ? null : (
          <EditRow
            as="tr"
            rowId="\u0000draft"
            rowRef={(node) => {
              draftRow.current = node;
            }}
            editable
            editing
            tabbable={false}
            className="group/row"
            onStart={() => {}}
            onCommit={saveDraft}
            onCancel={() => {
              backToAdd.current = true;
              create.onCancel();
            }}
            onMove={() => {}}
            onFocusRow={() => {}}
            onTabOut={(direction) => {
              /* Past the last control: saved, and the next one started — unless nothing
                 was written, which is «I am done». Backwards, the browser's way. */
              if (direction === "prev" || !touched.current) return false;
              create.onCommit(draft);
              start();
              return true;
            }}
          >
            {reorder.on ? <td {...bare(DRAFT_CELL, gripPlace, DRAFT_PINNED)} /> : null}
            {selecting ? <td {...bare(DRAFT_CELL, checkPlace, DRAFT_PINNED)} /> : null}
            {detail === undefined ? null : (
              <td {...bare(DRAFT_CELL, arrowPlace, DRAFT_PINNED)} />
            )}
            {columns.map((c, index) => (
              <td
                key={c.id}
                data-edit={c.input === undefined ? undefined : ""}
                {...bare(
                  cn(DRAFT_CELL, c.numeric === true && "text-right tabular-nums"),
                  drawn.column(index),
                  DRAFT_PINNED,
                )}
              >
                {c.input?.(draft, (next) => {
                  touched.current = true;
                  create.onChange(next);
                }) ?? null}
              </td>
            ))}
            {rowActions === undefined ? null : <td className={DRAFT_CELL} />}
          </EditRow>
        )}
      </tbody>

      {footer === null ? null : (
        <tfoot className="sticky bottom-0 z-10 bg-ground">
          <tr
            aria-rowindex={
              view.on ? 2 + entries.length + (draft === null ? 0 : 1) : undefined
            }
          >
            {reorder.on ? <td {...bare(FOOT_CELL, gripPlace, FOOT_PINNED)} /> : null}
            {selecting ? <td {...bare(FOOT_CELL, checkPlace, FOOT_PINNED)} /> : null}
            {detail === undefined ? null : (
              <td {...bare(FOOT_CELL, arrowPlace, FOOT_PINNED)} />
            )}
            {columns.map((c, i) => {
              const value = footer[i] ?? null;
              return (
                <td
                  key={c.id}
                  {...bare(
                    cn(
                      "px-3 py-1.5 text-meta font-semibold text-ink",
                      FOOT_CELL,
                      c.numeric === true && "text-right tabular-nums",
                    ),
                    drawn.column(i),
                    FOOT_PINNED,
                  )}
                >
                  {/* The label goes in the FIRST column and not in a separate
                      row: a footer that does not say what it is about is five
                      loose numbers. */}
                  {i === 0 && value === null ? (
                    <span className="text-muted">
                      {data.length.toLocaleString(copy.locale)}{" "}
                      {data.length === 1 ? copy.table.row : copy.table.rows}
                    </span>
                  ) : value === null ? null : (
                    aggregateLabel(copy, c, value)
                  )}
                </td>
              );
            })}
            {rowActions === undefined ? null : <td className={FOOT_CELL} />}
          </tr>
        </tfoot>
      )}
    </Table>
  );

  /* The variables the columns are drawn with, on a box that takes no place of its own. */
  const grid =
    columnLayout === undefined && onColumnLayoutChange === undefined ? (
      lines
    ) : (
      <div className="contents" {...drawn.box}>
        {lines}
      </div>
    );

  if (create === undefined) return <FieldBoundary>{grid}</FieldBoundary>;
  return (
    <FieldBoundary>
      <div className="flex min-w-0 flex-col">
        {grid}
        {/* Under the table, as text, like `EditableTable`'s «add»: what is about to happen
          is one more row right above it. Hidden while a record is being written — one
          at a time; `Tab` past the last control starts the next. */}
        {writing ? null : (
          <div className="px-1 py-0.5">
            <button
              ref={addButton}
              type="button"
              onClick={start}
              className="flex w-full items-center gap-1.5 rounded-control px-3 py-1 text-left text-meta text-primary transition-colors duration-(--duration-instant) hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
            >
              <Plus className="size-(--size-icon-sm)" strokeWidth={2.5} aria-hidden />
              {create.label ?? copy.table.add}
            </button>
          </div>
        )}
      </div>
    </FieldBoundary>
  );
}

/** What React draws nothing for: a row with it has no detail to open. */
function isNothing(content: ReactNode): boolean {
  return content === null || content === undefined || content === false;
}

/** The arrow that opens a row's detail. The press stays here: the row has its own. */
function DetailToggle({
  open,
  controls,
  onToggle,
}: {
  open: boolean;
  controls: string;
  onToggle: () => void;
}) {
  const copy = useUiCopy();
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      aria-label={copy.table.detail}
      className="inline-flex size-6 items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
    >
      <ChevronRight
        className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
          open ? "rotate-90" : ""
        }`}
        strokeWidth={2}
        aria-hidden
      />
    </button>
  );
}

/** The cell that says where a row of a tree is: its indentation, the arrow that opens what it
 *  holds, and what the column says. A row that holds nothing keeps the arrow's place, so the
 *  names of a level line up; a name in two lines stays beside its arrow. */
function Branch({
  branch,
  onToggle,
  children,
}: {
  branch: { depth: number; holds: boolean; open: boolean };
  onToggle: () => void;
  children: ReactNode;
}) {
  const copy = useUiCopy();
  return (
    <span
      data-ui="table.branch"
      data-depth={branch.depth}
      className="flex min-w-0 items-start gap-1"
      style={
        branch.depth === 0
          ? undefined
          : { paddingLeft: `calc(var(--spacing-indent) * ${branch.depth})` }
      }
    >
      {branch.depth === 0 ? null : (
        <span className="sr-only">
          {fillCopy(copy.table.level, { level: String(branch.depth + 1) })}
        </span>
      )}
      {branch.holds ? (
        <button
          type="button"
          aria-expanded={branch.open}
          aria-label={copy.table.branch}
          aria-keyshortcuts="ArrowLeft ArrowRight"
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
          /* The keys of every tree: → opens, ← closes. */
          onKeyDown={(event) => {
            if (event.key !== (branch.open ? "ArrowLeft" : "ArrowRight")) return;
            event.preventDefault();
            onToggle();
          }}
          className="hit-target inline-flex size-5 shrink-0 items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
        >
          <ChevronRight
            className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
              branch.open ? "rotate-90" : ""
            }`}
            strokeWidth={2}
            aria-hidden
          />
        </button>
      ) : (
        <span className="size-5 shrink-0" aria-hidden />
      )}
      <span className="min-w-0 flex-1">{children}</span>
    </span>
  );
}

/* A cell of the row being written: the table's cell, washed like an edited row. */
const DRAFT_CELL =
  "border-b border-line bg-primary/5 px-3 py-1 align-middle text-meta text-ink";

/* The rows that are not records draw their hairline and their band on the CELLS. The table is
   `border-separate` (a sticky header needs it), and in that model the browser ignores a
   border set on a `<tr>`: the piles' bands had no line under them and the footer none over it. */
const PILE_CELL = "border-b border-line bg-ground group-hover/pile:bg-ink/5";
const FOOT_CELL = "border-t border-line-strong";

/* The grounds of a pinned cell that is no `Td`: opaque, since the others pass under it. */
const DRAFT_PINNED =
  "sticky z-1 bg-ui-table-row before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-primary/5";
const FOOT_PINNED = "sticky z-1 bg-ground";

/** A cell drawn without `Td` — the row being written, the footer — where its column is. */
function bare(base: string, place: CellPlace | undefined, pinned: string) {
  return {
    style: place?.style,
    className: cn(
      base,
      place?.sized === true && "overflow-hidden text-ellipsis",
      place?.pinned === true && pinned,
      place?.edge === true && "border-r",
    ),
  };
}

/** The head over a column that is a control and not data: it carries no name. */
function HeadBlank({ place }: { place: CellPlace | undefined }) {
  return (
    <td {...bare("w-0 border-b border-line-strong", place, "sticky z-2 bg-ui-table-head")} />
  );
}
