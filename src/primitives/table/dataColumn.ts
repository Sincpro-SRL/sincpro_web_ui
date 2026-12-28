import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { extremesOf } from "@sincpro/web-ui/foundations/extremes";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { type Pile, pileItems } from "@sincpro/web-ui/foundations/grouping";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { currentCopyLocale, type UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import type { SortReader } from "@sincpro/web-ui/primitives/table/sorting";
import type { YesNoLook } from "@sincpro/web-ui/primitives/value/YesNo";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  DATA COLUMN — what a column of a list DECLARES, and what follows from it with no table.
 *
 *  Context: a column is written once and read in many places: the table's cells, its footer and
 *  its groups, the sheet, the report built from the groups, a card's one-line summary, the
 *  spreadsheet somebody downloads. Each asks the same questions — what the row is worth here,
 *  how that is read, what a set of rows adds up to — and the answers live here, so none of them
 *  writes the same total in another way.
 *
 *  Plain and without `"use client"`: a server that writes a report reads its columns too.
 * ==================================================================== */

/** A column of a list: what it says of each row, and what it adds up to over many. */
export interface DataColumn<T> {
  /** Its name: what `sort`, `columnLayout` and `Pile.totals` call it. */
  id: string;
  /** What is read over it — and over its sheet, its report, its groups. */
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
  /** A figure: to the right, in tabular figures — that is what lets a column be compared at a
   *  glance — and what can be added up (`aggregate`). */
  numeric?: boolean;
  /** Its width in pixels; what its content asks for without it. A person's own wins over it
   *  (`columnLayout`). */
  width?: number;
  /** What a group, and the footer (`totals`), say of its rows. Only of a `numeric` one. */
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
  /** `false` where an order means nothing: its header is not pressed, and no criterion that
   *  names it puts the rows in order. */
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
        numberFormat(locale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(value);
}

/**
 * The aggregate of a column over a set of rows.
 *
 * It lives outside the table because three places ask for it: the table's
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
  return aggregateNumbers(column.aggregate, numbers);
}

/** Some numbers brought to one, or `null` when there is none. */
export function aggregateNumbers(
  aggregate: Aggregate,
  numbers: readonly number[],
): number | null {
  if (numbers.length === 0) return null;
  const sum = () => numbers.reduce((total, each) => total + each, 0);
  switch (aggregate) {
    case "sum":
      return sum();
    case "mean":
      return sum() / numbers.length;
    case "min":
      return extremesOf(numbers)?.least ?? null;
    case "max":
      return extremesOf(numbers)?.most ?? null;
    case "unique":
      return new Set(numbers).size;
    default:
      return numbers.length;
  }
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
export function aggregateLabel<T>(
  copy: UiCopy,
  column: DataColumn<T>,
  value: number,
): string {
  const plain = numberFormat(copy.locale).format(value);
  /* Raw, a sum of amounts read «78.752,9»: one decimal lost and no currency, under a
     column whose every cell says «Bs. 12.300,00». */
  const format = columnFormat(column, copy.locale);
  const amount = format === undefined ? plain : format(value);
  switch (column.aggregate ?? "count") {
    case "sum":
      return amount;
    case "count":
      return `${plain} ${value === 1 ? copy.table.row : copy.table.rows}`;
    case "mean":
      return fillCopy(copy.table.mean, {
        value:
          format === undefined
            ? numberFormat(copy.locale, { maximumFractionDigits: 2 }).format(value)
            : amount,
      });
    case "min":
      return fillCopy(copy.table.min, { value: amount });
    case "max":
      return fillCopy(copy.table.max, { value: amount });
    case "unique":
      return fillCopy(copy.table.distinct, { value: plain });
  }
}

/**
 * How the columns are read to put the rows in order: the `value` of each one, but for the ones
 * that cannot be sorted. For `sortRows` and `compareBy`.
 */
export function sortReaderOf<T>(
  columns: readonly DataColumn<T>[] | undefined,
): SortReader<T> {
  const byId = new Map(columns?.map((column) => [column.id, column]));
  return (key) => {
    const column = byId.get(key);
    return column === undefined || column.sortable === false
      ? undefined
      : (row) => column.value(row);
  };
}
