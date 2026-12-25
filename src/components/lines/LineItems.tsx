"use client";

import {
  commitDraft,
  filterLines,
  type PastedLine,
  pasteOverLines,
  planRemoval,
} from "@sincpro/web-ui/components/lines/lines";
import {
  type ColumnSpec,
  useColumnControl,
} from "@sincpro/web-ui/components/listing/columns";
import { ColumnsMenu } from "@sincpro/web-ui/components/listing/ColumnsMenu";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { FieldBoundary, FieldIdsContext } from "@sincpro/web-ui/foundations/form";
import { type FormMode, useFormMode } from "@sincpro/web-ui/foundations/form";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { SearchField } from "@sincpro/web-ui/primitives/choice/SearchField";
import { Dialog, type DialogContext } from "@sincpro/web-ui/primitives/dialog/Dialog";
import { TextInput } from "@sincpro/web-ui/primitives/field/Field";
import type { FlagTone } from "@sincpro/web-ui/primitives/notice/Flag";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { useToast } from "@sincpro/web-ui/primitives/notice/Toast";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/DataTable";
import {
  EditableTable,
  type EditAdd,
  type EditBands,
  type EditCellState,
  type EditColumn,
  type EditLayout,
  type EditRowState,
  type PastedAt,
  type PastedRange,
} from "@sincpro/web-ui/primitives/table/EditableTable";
import {
  Totals,
  type TotalsProps,
  type TotalsRow,
} from "@sincpro/web-ui/primitives/value/Totals";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

/* ==================================================================== *
 *  LINE ITEMS — the sub-list inside a record (Odoo's one2many).
 *
 *  The lines of an invoice, of a sales order, of an accounting entry. It is the
 *  block a person spends most of a document in, so it answers four questions in
 *  the order they are asked: how many lines are there (the count), where is the
 *  one I want (the search, only when there are enough to need one), what does
 *  each one say (the table), and how much does it all add up to (the totals,
 *  apart and on the right).
 *
 *  ── Two ways to edit, for two sizes of change ───────────────────────
 *
 *  A quantity is fixed where it is read: the table is the system's
 *  `EditableTable`, so touching a row puts the row into editing and the cells
 *  that declared `edit` become controls. Changing the whole line —another
 *  product, its price and discount together— is a small form, so it opens the
 *  line in a `Dialog` with real fields and «Listo» / «Cancelar». The dialog is
 *  also the keyboard's way in: «Editar la línea» is a button on every row, and
 *  closing the dialog gives focus back to it (React Aria restores it).
 *
 *  ── Two ways to add, too ────────────────────────────────────────────
 *
 *  `adding="editor"` opens the blank line in the dialog: a line with six
 *  fields, or one that needs to be thought before it exists. `adding="inline"`
 *  is Odoo's `editable="bottom"`: «Agregar una línea» sits under the grid, the
 *  new row appears there already open with the focus on its first control, and
 *  `Tab` past the last control of the last line starts the next one — the way
 *  someone enters twenty lines off a paper order without touching the mouse. A
 *  line added and left blank goes away by itself. Every column the new line
 *  needs must then have an `edit` (the product too: a `Picker` fits a cell);
 *  the dialog stays for changing a whole line, from its pencil.
 *
 *  ── Sections and notes (`structure`) ───────────────────────────────
 *
 *  An order of forty lines is read in parts — «Equipos», «Instalación»,
 *  «Soporte» — and a sentence between lines says what a column cannot. With
 *  `structure` some lines are SECTIONS or NOTES (Odoo's `display_type`): they
 *  are drawn as bands across the row (`EditableTable`'s `bands`), a section
 *  shows what its lines add up to in the columns that declared `subtotal`, and
 *  «Agregar una sección» / «Agregar una nota» sit under the grid. They are
 *  always written in place — a dialog for one title is a form for nothing —,
 *  they are not counted as lines, and a search shows only lines: a section
 *  with none of its lines left would be a title over nothing.
 *
 *  ── Optional columns ────────────────────────────────────────────────
 *
 *  A real invoice line has ten fields; a screen shows five. A column with
 *  `optional` can be hidden from the same columns menu the lists use
 *  (`ColumnsMenu`), and `defaultHidden` starts it off — Odoo's
 *  `optional="show" | "hide"`. Who remembers the choice is the owner
 *  (`visibleColumnIds`), or this block for as long as it lives.
 *
 *  ── On a phone the line is a card, and a press opens the editor ─────
 *
 *  Below `--container-handheld` the table draws each line as a stacked card
 *  (`EditableTable`): the product on top, «12 × Bs. 120,00 · desc. 10 %» under
 *  it and the amount at the right, in ink — the figure that was clipped off the
 *  side of a five-column grid. Where each column goes is the column's
 *  (`stack`, `brief`), not a special case here. There is no hover on a phone, so
 *  the pencil and the trash waiting on the row would be invisible: the card
 *  itself is the way in —a press, or `Enter`, opens the line in the editor, a
 *  bottom sheet there— and the editor carries «Quitar la línea» (on every width:
 *  Odoo's line dialog does too, and the trash on the row stays on a desk).
 *
 *  ── A line's key is LOCAL, not its id on the server ─────────────────
 *
 *  `getLineId` is the line's key on this screen. A line just added has no id on the server
 *  yet, so it gets a local key when it is made (`newLine`: `crypto.randomUUID()`), and it
 *  KEEPS it after the save gives it a server id — that id goes in a field of its own. A key
 *  that changes is a different line to React: the row being written is unmounted and loses
 *  the focus, the editor closes, and an undo puts back a line under a key that is gone.
 *  Whoever sends the lines maps local key → server id; this block never sees the second.
 *
 *  ── Per line and per cell: what the backend says (`cellState`, `rowState`) ──
 *
 *  A column declares what it is for every line; the backend decides per line — a delivered
 *  line is read only, a service has no lot, the price is wrong on line 3. `cellState` says
 *  it cell by cell (readonly, required, hidden, an error, a warning), `rowState` line by line
 *  (readonly). The error is drawn under the value and reaches the control the column wrote
 *  as `aria-invalid` and `aria-describedby`, through the form contract — the block does not
 *  know what control it is. A warning about one value is a `flag` on that cell; one about
 *  the whole line stays `flag` on the line.
 *
 *  ── Removing is undone, not confirmed ───────────────────────────────
 *
 *  «¿Seguro que querés quitar la línea?» on every line trains people to press
 *  «sí» without reading. The line goes at once and a notice offers the way back
 *  (PRINCIPLES §7); the component hands the removed line and its position back to
 *  whoever owns the lines, so the undo puts it exactly where it was.
 *
 *  ── One action ──────────────────────────────────────────────────────
 *
 *  «Agregar una línea» is the only button of the block, and it is secondary: the
 *  primary action belongs to the record (Publicar, Guardar), and a screen has one.
 * ==================================================================== */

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

/** The notice is optional: without a `ToastProvider` the line is still removed, just
 *  without the way back — a missing provider must not break a form. */
function useOptionalToast(): ReturnType<typeof useToast> | null {
  try {
    return useToast();
  } catch {
    return null;
  }
}

function plain(v: string | number | boolean | null): string {
  return v === null ? "" : String(v);
}

type Session<T> = { id: string | null; draft: T; tried: boolean };

/**
 * The lines of a document inside its record: a count and a search above, the lines
 * (edited in place or in a popup editor), and the totals under them on the right.
 *
 * Context: the record used to compose this by hand — a `Table`, its rows, a
 * `Totals` — and every module did it a little differently: where «add» went, whether
 * removing asked first, what an empty document said. One component, built on
 * `EditableTable` and `Dialog`, makes the one2many the same block everywhere.
 */
export function LineItems<T>({
  lines,
  columns,
  getLineId,
  lineLabel,
  mode,
  onChange,
  onAdd,
  newLine,
  moreAdds,
  addLabel,
  onRemove,
  onRestore,
  editor,
  isValid,
  context,
  searchText,
  searchFrom = 8,
  totals,
  layout = "auto",
  adding,
  onOpenLine,
  flag,
  cellState,
  rowState,
  structure,
  onReorder,
  onPasteLines,
  visibleColumnIds,
  onVisibleColumnIdsChange,
}: LineItemsProps<T>) {
  const copy = useUiCopy();
  const toast = useOptionalToast();
  const read = useFormMode(mode) === "read";
  const root = useRef<HTMLDivElement>(null);
  const searchLabelId = useId();
  const formId = useId();
  const [query, setQuery] = useState("");
  const [session, setSession] = useState<Session<T> | null>(null);
  const [open, setOpen] = useState(false);
  /* The draft the form submits, read from a ref: Enter in a number field commits
     the typed text and submits in the same keystroke, before a re-render. */
  const draftRef = useRef<T | null>(null);
  /* Where focus goes after a removal: the button that was pressed is gone with its
     row, and focus falling to the page is losing the place. */
  const focusNext = useRef<{ id: string | null } | null>(null);

  const canChange = !read && onChange !== undefined;
  const canAdd = !read && onAdd !== undefined && newLine !== undefined;
  const canRemove = !read && onRemove !== undefined;
  /* The whole line opens either in this block's own dialog (`editor`) or wherever the app
     opens records (`onOpenLine`, a modal of the workspace) — never both, so a line's form never
     sits on top of another modal. */
  const canEdit = (canChange && editor !== undefined) || onOpenLine !== undefined;
  const openLine = (id: string, line: T) => {
    if (onOpenLine !== undefined) onOpenLine(id);
    else openEditor(id, line);
  };
  const inline =
    canAdd && (adding ?? (editor === undefined ? "inline" : "editor")) === "inline";

  const labelOf = (line: T): string => {
    if (lineLabel !== undefined) return lineLabel(line);
    const first = columns[0];
    if (first === undefined) return getLineId(line);
    return first.text?.(line) ?? plain(first.value(line));
  };

  const kindOf = (line: T) => structure?.kind(line) ?? "line";
  /* Sections and notes are not lines: they are not counted, and a search leaves only lines. */
  const lineCount =
    structure === undefined ? lines.length : lines.filter((l) => kindOf(l) === "line").length;
  const searchable = lineCount > searchFrom;
  const q = searchable ? query.trim() : "";
  const shown = useMemo(() => {
    const found = filterLines(
      lines,
      q,
      (line) =>
        searchText !== undefined
          ? searchText(line)
          : columns.map((c) => c.text?.(line) ?? plain(c.value(line))).join(" "),
      copy.locale,
    );
    return q === "" || structure === undefined
      ? found
      : found.filter((l) => structure.kind(l) === "line");
  }, [lines, columns, searchText, q, copy.locale, structure]);

  /* ── which columns are on screen ── */
  const specs = useMemo<ColumnSpec[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        label: c.header,
        optional: c.optional === true,
        ...(c.defaultHidden === true ? { defaultHidden: true } : {}),
      })),
    [columns],
  );
  /* `visibleColumnIds` alone is a fixed choice, the way a controlled input without
     `onChange` is: the owner said which columns, and the menu cannot change them. */
  const columnControl = useColumnControl(
    specs,
    visibleColumnIds === undefined && onVisibleColumnIdsChange === undefined
      ? {}
      : {
          ...(visibleColumnIds === undefined ? {} : { visibleIds: visibleColumnIds }),
          onVisibleIdsChange: onVisibleColumnIdsChange ?? (() => {}),
        },
  );
  const onScreen = columns.filter((c) => columnControl.isVisible(c.id));

  useEffect(() => {
    const target = focusNext.current;
    if (target === null) return;
    focusNext.current = null;
    const scope = root.current;
    if (scope === null) return;
    /* The next line's first button on a desk; on a phone its card, which has none. */
    const next =
      target.id === null
        ? null
        : (scope.querySelector<HTMLElement>(
            `[data-line="${CSS.escape(target.id)}"] button`,
          ) ?? scope.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(target.id)}"]`));
    (next ?? scope.querySelector<HTMLElement>("[data-line-add]"))?.focus();
  }, [lines]);

  /* ── the editor ─────────────────────────────────────────────────── */

  const openEditor = (id: string | null, draft: T) => {
    draftRef.current = draft;
    setSession({ id, draft, tried: false });
    setOpen(true);
  };
  const setDraft = (next: T) => {
    draftRef.current = next;
    setSession((s) => (s === null ? s : { ...s, draft: next }));
  };
  const save = () => {
    const draft = draftRef.current;
    if (session === null || draft === null) return;
    const commit = commitDraft(session.id, draft, isValid);
    if (commit.kind === "invalid") {
      setSession({ ...session, draft, tried: true });
      return;
    }
    if (commit.kind === "add") {
      /* A new line is shown even if it does not match the search: adding one and
         not seeing it is the worst answer. */
      setQuery("");
      onAdd?.(commit.line);
    } else onChange?.(commit.id, commit.line);
    setOpen(false);
  };

  const add = () => {
    if (newLine === undefined) return;
    const blank = newLine();
    if (editor === undefined) {
      setQuery("");
      onAdd?.(blank);
    } else openEditor(null, blank);
  };

  /* In place: the table opens the row whose id this returns. */
  const addInline = (make: (() => T) | undefined = newLine): string | undefined => {
    if (make === undefined) return undefined;
    const blank = make();
    setQuery("");
    onAdd?.(blank);
    return getLineId(blank);
  };

  const pasteLines = (grid: PastedRange, at: PastedAt) => {
    const pasted = pasteOverLines(grid, at, shown, {
      getId: getLineId,
      isLine: (line) => kindOf(line) === "line",
      canChange: (line) => canChange && rowState?.(line)?.readonly !== true,
      newLine: onAdd === undefined ? undefined : newLine,
    });
    if (pasted.some((one) => one.kind === "add")) setQuery("");
    onPasteLines?.(pasted);
  };

  /* A section and a note are always written in place, editor or not. */
  const bandAdds: EditAdd[] =
    read || onAdd === undefined || structure === undefined
      ? []
      : [
          ...(structure.newSection === undefined
            ? []
            : [
                {
                  label: copy.lines.addSection,
                  onAdd: () => addInline(structure.newSection),
                },
              ]),
          ...(structure.newNote === undefined
            ? []
            : [{ label: copy.lines.addNote, onAdd: () => addInline(structure.newNote) }]),
        ];
  const inPlace = inline || bandAdds.length > 0;
  /* The other ways to add: in the table's add row in place, beside the button otherwise. Each
     clears the search first, as adding a line does — what it adds would land out of sight —, and
     answers nothing: its lines arrive through `lines`, never as the table's new draft row (which
     the table would take back, with no «Deshacer», if left untouched). */
  const others: readonly LineAdd[] = read
    ? []
    : (moreAdds ?? []).map((other) => ({
        label: other.label,
        onAdd: () => {
          setQuery("");
          other.onAdd();
        },
      }));
  const tableAdds: EditAdd[] = inline ? [...bandAdds, ...others] : bandAdds;

  const bands: EditBands<T> | undefined =
    structure === undefined
      ? undefined
      : {
          kind: (line) => {
            const k = structure.kind(line);
            return k === "line" ? null : k;
          },
          render: (line) => structure.text(line),
          ...(canChange
            ? {
                edit: (line: T, set: (next: T) => void) => (
                  <TextInput
                    aria-label={
                      structure.kind(line) === "section"
                        ? copy.lines.section
                        : copy.lines.note
                    }
                    value={structure.text(line)}
                    onChange={(text) => set(structure.withText(line, text))}
                  />
                ),
              }
            : {}),
          total: (column, under) =>
            columns.find((c) => c.id === column.id)?.subtotal?.(under) ?? null,
        };

  const remove = (line: T) => {
    const id = getLineId(line);
    const { index, focus } = planRemoval(lines, shown, id, getLineId);
    focusNext.current = { id: focus };
    onRemove?.(id);
    toast?.show({
      message: fillCopy(copy.lineItems.removed, { name: labelOf(line) }),
      ...(onRestore === undefined
        ? {}
        : {
            action: {
              label: copy.lineItems.undo,
              onSelect: () => onRestore(line, index),
            },
          }),
    });
  };

  /* ── the table ──────────────────────────────────────────────────── */

  const tableColumns: EditColumn<T>[] = onScreen.map((c) => ({
    id: c.id,
    header: c.header,
    ...(c.width === undefined ? {} : { width: c.width }),
    ...(c.numeric === undefined ? {} : { numeric: c.numeric }),
    ...(c.stack === undefined ? {} : { stack: c.stack }),
    ...(c.brief === undefined ? {} : { brief: c.brief }),
    fill: c.fill,
    render: (line: T) => {
      /* `cell` draws it; without one, `text` is how it READS — the raw `value` is what the
         search and the sort compare («3» is a unit id; «caja ×12» is what it says). The
         same order `DataTable` follows. */
      const drawn =
        c.cell !== undefined
          ? c.cell(line)
          : c.text !== undefined
            ? c.text(line)
            : plain(c.value(line));
      /* An amount never breaks in two: «Bs.» over «12.500,00» reads as two values. */
      return c.numeric === true ? <span className="whitespace-nowrap">{drawn}</span> : drawn;
    },
    ...(c.edit === undefined || !canChange
      ? {}
      : {
          /* The control takes the column's width and does not impose its own: an input's
             natural width is twenty characters, and in an auto-sized table that pushes
             the amounts off the card the moment a row goes into editing. */
          edit: (line: T, set: (next: T) => void) => (
            <div className="contain-inline-size">{c.edit?.(line, set)}</div>
          ),
        }),
  }));

  if (canEdit || canRemove) {
    tableColumns.push({
      id: "\u0000actions",
      header: "",
      width: 1,
      /* On a card the press opens the editor, and the editor removes: the buttons
         would be two more targets on a small screen. Without an editor the trash
         is the only way to remove, so it stays — at the card's top right, lit. */
      stack: canEdit ? "hidden" : "trail",
      onBands: true,
      render: (line: T) => {
        const id = getLineId(line);
        const nameId = `${formId}-line-${id}`;
        return (
          /* Hidden until the row is hovered or holds focus, like `RowActions`: a pencil
             and a trash can lit on each of twenty lines are forty invitations. They
             fade instead of unmounting, so Tab still reaches them. Pressing them does
             not put the row into in-place editing. */
          <span
            data-line={id}
            className="flex items-center justify-end gap-0.5 whitespace-nowrap opacity-0 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 focus-within:opacity-100 in-data-stacked:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <span id={nameId} className="sr-only">
              {labelOf(line)}
            </span>
            {canEdit && kindOf(line) === "line" && rowState?.(line)?.readonly !== true ? (
              <IconButton
                icon={Pencil}
                label={copy.lines.edit}
                aria-describedby={nameId}
                haspopup="dialog"
                onClick={() => openLine(id, line)}
              />
            ) : null}
            {canRemove ? (
              <IconButton
                icon={Trash2}
                label={copy.lines.remove}
                tone="danger"
                aria-describedby={nameId}
                onClick={() => remove(line)}
              />
            ) : null}
          </span>
        );
      },
    });
  }

  /* In place, «add» is the table's own row under the grid: where the line will appear. */
  const addButton =
    canAdd && !inline ? (
      <span className="flex items-center gap-2">
        {others.map((other) => (
          <Button key={other.label} role="ghost" size="sm" onClick={other.onAdd}>
            {other.label}
          </Button>
        ))}
        <Button role="secondary" size="sm" icon={Plus} onClick={add} data-line-add="">
          {addLabel ?? copy.lines.add}
        </Button>
      </span>
    ) : null;

  const count =
    q === ""
      ? fillCopy(lineCount === 1 ? copy.lineItems.one : copy.lineItems.many, {
          count: lineCount.toLocaleString(copy.locale),
        })
      : fillCopy(copy.lineItems.shown, {
          shown: shown.length.toLocaleString(copy.locale),
          count: lineCount.toLocaleString(copy.locale),
        });

  return (
    /* A collection is many controls, each named by its column: no enclosing `Field`
       reaches inside (see `FieldBoundary`). */
    <FieldBoundary>
      <section
        ref={root}
        aria-label={copy.lineItems.table}
        className="flex min-w-0 flex-col gap-4"
      >
        {/* Empty, a document that can still change shows its table — the headers say what
          a line will hold, and «add» is right where the first one appears. Only one that
          cannot change says it in a sentence. */}
        {lines.length === 0 && !canAdd ? (
          /* Said, with its way out: an empty document is a question («what is sold
           here?»), not a blank box. In read mode there is no way out to offer. */
          <Empty align="start" sentence={copy.lines.empty} action={addButton ?? undefined} />
        ) : (
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
              {searchable ? (
                <div className="w-full max-w-(--container-search) min-w-0 flex-1">
                  <span id={searchLabelId} className="sr-only">
                    {copy.lines.search}
                  </span>
                  {/* Named through the field context, the way a control inside a `Field`
                    is — the label is read aloud and not drawn: the placeholder already
                    says it on screen. */}
                  <FieldIdsContext.Provider
                    value={{
                      id: `${searchLabelId}-input`,
                      labelId: searchLabelId,
                      describedBy: undefined,
                      invalid: false,
                    }}
                  >
                    <SearchField
                      value={query}
                      onChange={setQuery}
                      placeholder={copy.lines.search}
                    />
                  </FieldIdsContext.Provider>
                </div>
              ) : null}
              <span className="text-meta text-muted tabular-nums" aria-live="polite">
                {count}
              </span>
              {columnControl.hasOptional || addButton !== null ? (
                <span className="ml-auto flex items-center gap-2">
                  <ColumnsMenu control={columnControl} />
                  {addButton}
                </span>
              ) : null}
            </div>

            <EditableTable<T>
              rows={shown}
              columns={tableColumns}
              getRowId={getLineId}
              empty={
                lines.length === 0
                  ? copy.lines.empty
                  : fillCopy(copy.lineItems.noMatch, { query: query.trim() })
              }
              layout={layout}
              onAdd={inline ? () => addInline() : undefined}
              addLabel={inline ? (addLabel ?? copy.lines.add) : undefined}
              adds={tableAdds.length === 0 ? undefined : tableAdds}
              bands={bands}
              flag={flag}
              cellState={cellState}
              rowState={rowState}
              onReorder={onReorder === undefined || read ? undefined : onReorder}
              onPasteGrid={read || onPasteLines === undefined ? undefined : pasteLines}
              onDiscard={inPlace && onRemove !== undefined ? onRemove : undefined}
              onOpen={
                canEdit
                  ? (id: string) => {
                      const line = lines.find((l) => getLineId(l) === id);
                      /* A read-only line opens no form to change it. */
                      if (line !== undefined && rowState?.(line)?.readonly !== true) {
                        openLine(id, line);
                      }
                    }
                  : undefined
              }
              onChange={
                canChange && columns.some((c) => c.edit !== undefined)
                  ? (id: string, next: T) => onChange?.(id, next)
                  : undefined
              }
            />
          </div>
        )}

        {totals === undefined || ("length" in totals && totals.length === 0) ? null : (
          /* Inset like the table's cells, so the last figure lines up with the amounts. */
          <div className="px-4">
            {"length" in totals ? <Totals rows={totals} /> : <Totals {...totals} />}
          </div>
        )}

        {editor === undefined || session === null ? null : (
          <Dialog
            open={open}
            width="sm"
            title={session.id === null ? copy.lineItems.newLine : copy.lines.edit}
            context={context}
            subtitle={session.id === null ? undefined : labelOf(session.draft)}
            onClose={() => setOpen(false)}
            footer={
              <>
                {session.id === null || !canRemove ? null : (
                  /* Apart, at the other end from «Listo»: removing is not the way the
                   form is meant to close. */
                  <span className="mr-auto">
                    <IconButton
                      icon={Trash2}
                      label={copy.lines.remove}
                      tone="danger"
                      onClick={() => {
                        const line = lines.find((l) => getLineId(l) === session.id);
                        setOpen(false);
                        if (line !== undefined) remove(line);
                      }}
                    />
                  </span>
                )}
                <Button role="ghost" size="sm" onClick={() => setOpen(false)}>
                  {copy.dialog.cancel}
                </Button>
                <Button role="primary" size="sm" type="submit" form={formId}>
                  {copy.lines.done}
                </Button>
              </>
            }
          >
            <form
              id={formId}
              noValidate
              onSubmit={(e) => {
                /* For React the window is inside the form that opened it: this is not its submit. */
                e.stopPropagation();
                e.preventDefault();
                save();
              }}
              className="flex flex-col gap-3"
            >
              {editor(session.draft, setDraft, {
                tried: session.tried,
                isNew: session.id === null,
              })}
            </form>
          </Dialog>
        )}
      </section>
    </FieldBoundary>
  );
}
