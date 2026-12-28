import type { PastedLine } from "@sincpro/web-ui/components/lines/lines";
import type { FormMode } from "@sincpro/web-ui/foundations/form";
import type { DialogContext } from "@sincpro/web-ui/primitives/dialog/Dialog";
import type { FlagTone } from "@sincpro/web-ui/primitives/notice/Flag";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import type {
  EditCellState,
  EditColumn,
  EditLayout,
  EditRowState,
} from "@sincpro/web-ui/primitives/table/EditableTable";
import type { TotalsProps, TotalsRow } from "@sincpro/web-ui/primitives/value/Totals";
import type { ReactNode } from "react";

/**
 * A column of the lines. The same contract as `DataTable`'s columns —`value` is
 * the raw value (what the search reads), `cell` how it is drawn, `text` how it
 * reads as plain text— plus `edit`, the control that replaces the cell when the
 * row is being edited in place.
 */
export type LineItemColumn<T> = Pick<
  DataColumn<T>,
  | "id"
  | "header"
  | "value"
  | "cell"
  | "text"
  | "numeric"
  | "width"
  | "optional"
  | "defaultHidden"
> &
  /* Where the column goes on a phone, and how it reads in the card's detail line —
     `EditableTable`'s contract, passed through. */
  Pick<EditColumn<T>, "stack" | "brief" | "fill"> & {
    /** The control while the row is edited in place. Without it the cell stays read
     *  only — a computed amount, a code. Only simple values belong here; the whole
     *  line is edited in the `editor`. */
    edit?: (line: T, set: (next: T) => void) => ReactNode;
    /** What the lines of a section add up to in this column, already formatted. Only
     *  with `structure`; without it the section says nothing in this column. */
    subtotal?: (lines: readonly T[]) => ReactNode;
  };

/** Another way to add lines, beside «Agregar una línea»: its words, and what starts it. */
export type LineAdd = {
  label: string;
  onAdd: () => void;
};

/** Which lines are sections or notes, and how their text is read and written. See
 *  «Sections and notes» in the file's header. */
export type LineStructure<T> = {
  kind: (line: T) => "line" | "section" | "note";
  text: (line: T) => string;
  withText: (line: T, text: string) => T;
  /** A blank section; enables «Agregar una sección». */
  newSection?: () => T;
  /** A blank note; enables «Agregar una nota». */
  newNote?: () => T;
};

/** What the popup editor receives besides the draft. */
export type LineEditorState = {
  /** «Listo» was pressed and the draft was not valid: show the errors now, not before. */
  tried: boolean;
  /** A line that does not exist yet. */
  isNew: boolean;
};

export type LineItemsProps<T> = {
  lines: readonly T[];
  columns: readonly LineItemColumn<T>[];
  /** The line's key on this screen — LOCAL, not its id on the server: a new line gets one
   *  when it is made and keeps it after saving. See «A line's key is local» above. */
  getLineId: (line: T) => string;
  /** How a line is named — in the removal notice, the editor's header and for the
   *  screen reader next to each row's buttons. Defaults to the first column's text. */
  lineLabel?: (line: T) => string;
  /** `read` for a document that can no longer change (a posted invoice): no add, no
   *  edit, no remove — just the lines. By default it inherits the form's mode. */
  mode?: FormMode;
  /** A line changed, in place or in the editor. Without it nothing is editable. */
  onChange?: (id: string, next: T) => void;
  /** A new line, already filled in the editor (or blank, without an editor). */
  onAdd?: (line: T) => void;
  /** The blank line «Agregar una línea» starts from. Required for adding. It carries its
   *  local key from here — `{ key: crypto.randomUUID(), … }` — since it has no server id. */
  newLine?: () => T;
  /**
   * Other ways to add, beside «Agregar una línea» and quieter than it: several at once («Agregar
   * varios…», one line per record chosen), from a catalog. Each starts its own flow; the lines it
   * makes arrive in `lines` as any other. In place they sit in the table's add row, beside a
   * section and a note; with the dialog, beside the add button. None in `read`.
   */
  moreAdds?: readonly LineAdd[];
  /** The main add action, in both the inline and dialog layouts. */
  addLabel?: string;
  /** A line was removed. It is gone at once; the notice offers to undo it. */
  onRemove?: (id: string) => void;
  /** Put a removed line back where it was. Without it the notice has no «Deshacer». */
  onRestore?: (line: T, index: number) => void;
  /** The whole line as a form: the product, the quantity, the price, the discount.
   *  Written with the system's `Field` controls; `set` replaces the draft. */
  editor?: (draft: T, set: (next: T) => void, state: LineEditorState) => ReactNode;
  /** Whether the draft can be saved. When it cannot, «Listo» keeps the editor open
   *  and `state.tried` turns on so the editor can say what is missing. */
  isValid?: (draft: T) => boolean;
  /** What the editor is about, in its header: «factura · FAC/2026/0118». */
  context?: DialogContext;
  /** What the search reads. Defaults to every column's `text` or `value`. */
  searchText?: (line: T) => string;
  /** The search shows up only with MORE lines than this. Four lines are read, not
   *  searched; a search box over them is a control that answers nothing. */
  searchFrom?: number;
  /** The money summary under the lines, on the right: the system's `Totals`. Its rows,
   *  or all of it — payments deducted, the balance due, the credits that can be applied. */
  totals?: readonly TotalsRow[] | TotalsProps;
  /** `auto` (the default) draws the lines as stacked cards below
   *  `--container-handheld`; `table` and `stacked` force one. */
  layout?: EditLayout;
  /** How «Agregar una línea» adds: `editor` opens the blank line in the dialog;
   *  `inline` puts it in the table, open, under the others (see the file's header).
   *  By default the dialog when there is an `editor`, the table when there is not. */
  adding?: "inline" | "editor";
  /** Open the whole line somewhere else than this block's dialog — a modal of the workspace, so
   *  the line opens as «S00142 › Línea 3» and can go deeper (its product, its lot) without
   *  a modal over a modal. When given, it replaces `editor` for existing lines. */
  onOpenLine?: (id: string) => void;
  /** A warning about one line, on the line: «Sin existencias», «Precio bajo el costo».
   *  `EditableTable`'s `flag`, passed through. */
  flag?: (
    line: T,
  ) => { tone: FlagTone; label: string; detail?: ReactNode; owner?: string } | null;
  /** What each cell is on each line — readonly, required, hidden, its error, its warning
   *  («precio bajo el costo» on the price) — as the backend says it per line and field.
   *  `EditableTable`'s `cellState`, passed through. The error reaches the cell's control as
   *  `aria-invalid` and `aria-describedby`. */
  cellState?: (line: T, columnId: string) => EditCellState | null;
  /** What a whole line is: `readonly` is read in place and offers no pencil (a delivered
   *  line). A line that should not be seen is not passed in `lines`. */
  rowState?: (line: T) => EditRowState | null;
  /** Sections and notes among the lines. See the file's header. */
  structure?: LineStructure<T>;
  /** The lines' order is the document's (Odoo's `sequence`): a grip at the start of each line
   *  drags it, Alt + ↑ / ↓ moves it. `EditableTable`'s `onReorder`, passed through. */
  onReorder?: (id: string, before: string | null) => void;
  /**
   * A range copied from a spreadsheet was pasted over the lines — the order the customer sent
   * in Excel —: each of its rows with the line it falls on (from the one in hand down, then new
   * ones from `newLine`) and what each cell says, by column, as they are on screen — and `texts`,
   * the row as it was copied, for an owner that reads the titles that came with it. A blank row
   * between two others comes with its cells empty: a gap in a copied column keeps its line.
   *
   * The owner reads the text — a price, a product's code — and writes the lines, in one change:
   * this block does not know what a column means, so it never writes text over a value. Without
   * it a paste goes to the control in hand. Off in `read`.
   */
  onPasteLines?: (pasted: readonly PastedLine<T>[]) => void;
  /** Which columns are on screen, when the owner remembers it (a preference). */
  visibleColumnIds?: readonly string[];
  onVisibleColumnIdsChange?: (ids: readonly string[]) => void;
};
