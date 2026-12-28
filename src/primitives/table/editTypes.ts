import type { Grouping } from "@sincpro/web-ui/foundations/grouping";
import type { FlagProps } from "@sincpro/web-ui/primitives/notice/Flag";
import type { StackPlace } from "@sincpro/web-ui/primitives/table/editRules";
import type { ReactNode } from "react";

/* What an editable table is told: its columns, its bands, what each cell is right now. */

/** How the rows are drawn: `auto` measures the box and stacks them below
 *  `--container-handheld`; `table` and `stacked` force one — a side panel that is
 *  always narrow, a test that has no box to measure. */
export type EditLayout = "auto" | "table" | "stacked";

export interface EditColumn<T> {
  id: string;
  header: string;
  width?: number;
  numeric?: boolean;
  /** How the cell reads when the row is NOT being edited. */
  render: (row: T) => ReactNode;
  /** The control, when the row is being edited. Without this the column is read
   *  only: an identifier or a computed value. Give the control an `aria-label`
   *  (the column's name, or a longer one): a cell has no `Field` to name it, and
   *  `Tab` through the row reads each control by that name. */
  edit?: (row: T, set: (next: T) => void) => ReactNode;
  /** The row with this column taken from the one above, which is what Ctrl/⌘+D does in its
   *  cell: `(row, above) => ({ ...row, warehouse: above.warehouse })`. Without it the key does
   *  nothing here — an identifier is not repeated. */
  fill?: (row: T, above: T) => T;
  /** Where the column goes in the stacked card, below `--container-handheld`. By
   *  default the first column is the `title`, the last numeric one the `amount` and
   *  the rest `detail`. `hidden` for what another column's `brief` already says. */
  stack?: StackPlace;
  /** How the column reads inside the card's detail line, when «header value» is not
   *  the way to say it: «12 × Bs. 120,00» for a quantity, «desc. 10 %» for a
   *  discount. `null` or `""` leaves it out of that row's line — a zero discount is
   *  not news. Without it the line reads «<header> <cell>». */
  brief?: (row: T) => ReactNode;
  /** Drawn on section and note rows too, instead of being covered by their text — the
   *  row's buttons. `render` receives the band's row. */
  onBands?: boolean;
}

/** A range of a spreadsheet, as rows of cells. */
export type PastedRange = readonly (readonly string[])[];

/** Where a range landed: the row —`null` past the last one— and the columns it covers, from the
 *  cell in hand to the right, in the order on screen. `grid[0][1]` is `columnIds[1]`'s. */
export type PastedAt = { rowId: string | null; columnIds: readonly string[] };

/** What a row that is not a line is. See «sections and notes» in the file's header. */
export type EditBands<T> = {
  /** `section` heads the lines under it; `note` is a sentence between lines; `null` is a
   *  line. */
  kind: (row: T) => "section" | "note" | null;
  /** The band's text as it reads. */
  render: (row: T) => ReactNode;
  /** Its control while the row is edited — a text field, named. */
  edit?: (row: T, set: (next: T) => void) => ReactNode;
  /** What a section's lines add up to in `column`, already formatted; `null` where the
   *  column does not add up. The lines are the ones under it until the next section. */
  total?: (column: EditColumn<T>, lines: readonly T[]) => ReactNode | null;
};

/** A warning drawn as a `Flag`: on a row (`flag`) or on one cell (`EditCellState.flag`). */
export type EditFlag = Omit<FlagProps, "children"> & { detail?: ReactNode; owner?: string };

/**
 * What ONE cell of one row is right now — said by whoever knows the record: the states the
 * backend sends per line and field. Every key left out keeps the column as declared.
 *
 * Context: a column declares what it is for every row (`edit`), but an ERP line decides
 * per row — a delivered line keeps its quantity, a service line has no lot, a discount is
 * required only past a threshold. The table does not know why; it is told, cell by cell.
 */
export type EditCellState = {
  /** Not written in on this row: the cell reads while the row is edited. */
  readonly?: boolean;
  /** Has to have a value: marked while the row is edited, and said to its control. */
  required?: boolean;
  /** Not there on this row (Odoo's per-row `invisible`): the cell is drawn empty. */
  hidden?: boolean;
  /** What is wrong with this value, said as what to put — under the value, with an icon,
   *  and the control is `aria-invalid` and described by it. `null` when nothing is. */
  error?: string | null;
  /** A warning about THIS value — «precio bajo el costo» on the price, not on the line. */
  flag?: EditFlag | null;
};

/** What a whole row is right now. A row that should not be seen is not passed at all. */
export type EditRowState = {
  /** Read, not written: walked with the arrows, never opened to edit. */
  readonly?: boolean;
};

/** One more way to add, beside «add a line»: a section, a note. */
export type EditAdd = {
  label: string;
  /** As `onAdd`: return the new row's id and it opens. */
  onAdd: () => string | void | Promise<string | void>;
};

/** What `EditableTable` takes. */
export type EditableTableProps<T> = {
  rows: readonly T[];
  columns: readonly EditColumn<T>[];
  /** The row's key on this screen, stable for as long as the row is drawn — a local key for
   *  a row the backend has not made yet, kept after it is saved. A key that changes is a new
   *  row to React: the row being written is unmounted and loses the focus. */
  getRowId: (row: T) => string;
  /** A control wrote in row `id`. Without it the table is read. */
  onChange?: (id: string, next: T) => void;
  /** The trash at the end of each row. */
  onRemove?: (id: string) => void;
  /** «Add a line». Return the new row's id —or a promise of it, when the backend makes
   *  the record— and the table opens that row with the focus on its first control.
   *  Return nothing and the row just appears, closed. The id is the row's KEY (`getRowId`):
   *  give a line the backend has not made a local one, and keep it after the save. */
  onAdd?: () => string | void | Promise<string | void>;
  addLabel?: string;
  /** The footer with the aggregates, already formatted. `null` on the columns that do not add up.
   *  Whoever composes computes it, because whoever composes knows what adding up means in their
   *  domain — a percentage is not summed, it is averaged. */
  totals?: readonly (ReactNode | null)[];
  /** What it says without a single row. */
  empty?: string;
  /**
   * Grouping, with the same contract as the rest of the data views.
   *
   * Editing and grouping do not get in each other's way: the row being edited is still a row,
   * and the pile only decides where it lands. What is not inherited is the order — the
   * rows of a pile stay together, so adding a new row puts it at the
   * end of everything and not inside the pile you were looking at, which is the
   * honest behaviour: it does not have a value yet in the field it is
   * grouped by.
   */
  grouping?: Grouping<T>;
  /** A column's total INSIDE a pile, already formatted, computed by whoever composes for the same
   *  reason as `totals`. */
  groupTotal?: (column: EditColumn<T>, rows: readonly T[]) => ReactNode | null;
  /** A height of its own, as `Table`'s: the lines scroll inside the box and the header
   *  sticks to its top. A number means pixels; a string goes through as is (`20rem`).
   *  Without it the table grows with its lines and the header sticks to the page. */
  height?: number | string;
  /** `auto` (the default) stacks the rows as cards when the box is narrower than
   *  `--container-handheld`; `table` and `stacked` force one. */
  layout?: EditLayout;
  /** Only in the stacked layout: pressing a card (or `Enter` / `F2` on it) calls this
   *  instead of editing the row in place — for a consumer that edits the whole row in a
   *  form of its own, a dialog that is a bottom sheet on a phone. The table ignores it:
   *  there the row is edited where it is read. */
  onOpen?: (id: string) => void;
  /** Take back a row `onAdd` opened when it is abandoned: `Escape` on it, or leaving it
   *  without a single change. Not `onRemove`: nobody removed a line, so there is nothing
   *  to undo or to announce. Without it the blank row stays. */
  onDiscard?: (id: string) => void;
  /** Rows that are not lines: sections and notes. See the file's header. */
  bands?: EditBands<T>;
  /** More ways to add, drawn beside «add» under the grid: «add a section», «add a note». */
  adds?: readonly EditAdd[];
  /** A warning about one row — stock, a price under cost — drawn as a `Flag` at its start.
   *  `null` for the rows with nothing to say, which should be most of them. `owner` is what
   *  the record's activity says it belongs to («Línea 3 · Impresora…»); without it, the
   *  row's first value. */
  flag?: (row: T) => EditFlag | null;
  /** What each cell is on each row — readonly, required, hidden, its error, its warning —
   *  as the backend says it per line. `null` keeps the column as declared. See
   *  `EditCellState`. */
  cellState?: (row: T, columnId: string) => EditCellState | null;
  /** What a whole row is: `readonly` is read, not opened. See `EditRowState`. */
  rowState?: (row: T) => EditRowState | null;
  /** The rows have an order of their own — the lines of an order, Odoo's `sequence` — and it
   *  is changed by dragging the grip at the start of a row, or with Alt + ↑ / ↓ on it. `before`
   *  is the row it lands in front of; `null`, the end. Off while grouped (the piles decide the
   *  order) and in the stacked layout. */
  onReorder?: (id: string, before: string | null) => void;
  /**
   * A RANGE was pasted over the table — copied from Excel, Sheets, LibreOffice — with the row it
   * landed on and the columns it covers, as they are on screen: the cell in hand's and the ones
   * at its right. The consumer reads each cell (a price, a date, a product's code), and applies
   * it or shows it first (`ChangeReview assisted={false}`): the table does not know what a
   * column means, so it never writes text over a value. A single word goes to the control in
   * hand, as always.
   */
  onPasteGrid?: (grid: PastedRange, at: PastedAt) => void;
};
