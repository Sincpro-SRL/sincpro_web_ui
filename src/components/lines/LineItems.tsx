"use client";

import { LineActions } from "@sincpro/web-ui/components/lines/LineActions";
import { gridBands, gridColumn } from "@sincpro/web-ui/components/lines/lineColumns";
import { LineEditorDialog } from "@sincpro/web-ui/components/lines/LineEditorDialog";
import { LineItemsBar } from "@sincpro/web-ui/components/lines/LineItemsBar";
import {
  columnText,
  pasteOverLines,
  planRemoval,
} from "@sincpro/web-ui/components/lines/lines";
import type { LineAdd, LineItemsProps } from "@sincpro/web-ui/components/lines/types";
import { useLineEditor } from "@sincpro/web-ui/components/lines/useLineEditor";
import { useLineSearch } from "@sincpro/web-ui/components/lines/useLineSearch";
import { useColumnControl } from "@sincpro/web-ui/components/listing/columns";
import type { ColumnSpec } from "@sincpro/web-ui/components/listing/columnSpecs";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { FieldBoundary, useFormMode } from "@sincpro/web-ui/foundations/form";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/toastContext";
import { EditableTable } from "@sincpro/web-ui/primitives/table/EditableTable";
import type {
  EditAdd,
  EditColumn,
  PastedAt,
  PastedRange,
} from "@sincpro/web-ui/primitives/table/editTypes";
import { Totals } from "@sincpro/web-ui/primitives/value/Totals";
import { Plus } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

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
 * The lines of a document inside its record: a count and a search above, the lines
 * (edited in place or in a popup editor), and the totals under them on the right.
 *
 * Context: the record used to compose this by hand — a `Table`, its rows, a
 * `Totals` — and every module did it a little differently: where «add» went, whether
 * removing asked first, what an empty document said. One component, built on
 * `EditableTable` and `Dialog`, makes the one2many the same block everywhere.
 *
 * This file is the frame: what can be done here, and which part does it. What is on screen is
 * `useLineSearch`'s, a line written whole is `useLineEditor`'s, and each region is a component
 * of its own.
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
  searchFrom,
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
  const toast = useToastIfAny();
  const read = useFormMode(mode) === "read";
  const search = useLineSearch({ lines, columns, structure, searchText, searchFrom });
  const columnControl = useLineColumns(columns, visibleColumnIds, onVisibleColumnIdsChange);
  const [root, focusOnceRemoved] = useFocusAfterRemoval(lines);

  const canChange = !read && onChange !== undefined;
  const canAdd = !read && onAdd !== undefined && newLine !== undefined;
  const canRemove = !read && onRemove !== undefined;
  /* The whole line opens either in this block's own dialog (`editor`) or wherever the app
     opens records (`onOpenLine`, a modal of the workspace) — never both, so a line's form never
     sits on top of another modal. */
  const canOpen = (canChange && editor !== undefined) || onOpenLine !== undefined;
  const inline =
    canAdd && (adding ?? (editor === undefined ? "inline" : "editor")) === "inline";

  const isLine = (line: T) => (structure?.kind(line) ?? "line") === "line";
  const isLocked = (line: T) => rowState?.(line)?.readonly === true;
  const labelOf = (line: T): string => {
    if (lineLabel !== undefined) return lineLabel(line);
    const first = columns[0];
    return first === undefined ? getLineId(line) : columnText(first, line);
  };

  /* ── adding ── */

  /* The search is cleared first: adding a line and not seeing it is the worst answer. */
  const addLine = (line: T) => {
    search.setQuery("");
    onAdd?.(line);
  };
  const lineEditor = useLineEditor({ isValid, onAdd: addLine, onChange });
  const add = () => {
    if (newLine === undefined) return;
    if (editor === undefined) addLine(newLine());
    else lineEditor.start(null, newLine());
  };
  /* In place: the table opens the row whose id this returns. */
  const addInPlace = (make: () => T): string => {
    const blank = make();
    addLine(blank);
    return getLineId(blank);
  };
  /* A section and a note are always written in place, editor or not. */
  const bandAdds: readonly EditAdd[] =
    read || onAdd === undefined
      ? []
      : [
          { label: copy.lines.addSection, make: structure?.newSection },
          { label: copy.lines.addNote, make: structure?.newNote },
        ].flatMap(({ label, make }) =>
          make === undefined ? [] : [{ label, onAdd: () => addInPlace(make) }],
        );
  /* The other ways to add: in the table's add row in place, beside the button otherwise. They
     answer nothing: their lines arrive through `lines`, never as the table's new draft row
     (which the table would take back, with no «Deshacer», if left untouched). */
  const otherAdds: readonly LineAdd[] = read
    ? []
    : (moreAdds ?? []).map((other) => ({
        label: other.label,
        onAdd: () => {
          search.setQuery("");
          other.onAdd();
        },
      }));
  const tableAdds: readonly EditAdd[] = inline ? [...bandAdds, ...otherAdds] : bandAdds;

  /* ── opening, removing, pasting ── */

  const lineOf = (id: string) => lines.find((line) => getLineId(line) === id);
  const openLine = (id: string) => {
    const line = lineOf(id);
    /* A read-only line opens no form to change it. */
    if (line === undefined || isLocked(line)) return;
    if (onOpenLine !== undefined) onOpenLine(id);
    else lineEditor.start(id, line);
  };
  const removeLine = (id: string) => {
    const line = lineOf(id);
    if (line === undefined) return;
    const { index, focus } = planRemoval(lines, search.shown, id, getLineId);
    focusOnceRemoved(focus);
    onRemove?.(id);
    toast?.show({
      message: fillCopy(copy.lineItems.removed, { name: labelOf(line) }),
      action:
        onRestore === undefined
          ? undefined
          : { label: copy.lineItems.undo, onSelect: () => onRestore(line, index) },
    });
  };
  /* The same two functions on every render: see `LineActions`. */
  const latest = useLatest({ openLine, removeLine });
  const lineActions = useMemo(
    () => ({
      onEdit: (id: string) => latest.current.openLine(id),
      onRemove: (id: string) => latest.current.removeLine(id),
    }),
    [latest],
  );
  const pasteLines = (grid: PastedRange, at: PastedAt) => {
    const pasted = pasteOverLines(grid, at, search.shown, {
      getId: getLineId,
      isLine,
      canChange: (line) => canChange && !isLocked(line),
      newLine: onAdd === undefined ? undefined : newLine,
    });
    if (pasted.some((one) => one.kind === "add")) search.setQuery("");
    onPasteLines?.(pasted);
  };

  /* ── the grid ── */

  const gridColumns: EditColumn<T>[] = columns
    .filter((column) => columnControl.isVisible(column.id))
    .map((column) => gridColumn(column, canChange));
  if (canOpen || canRemove) {
    gridColumns.push({
      id: "\u0000actions",
      header: "",
      width: 1,
      /* On a card the press opens the editor, and the editor removes: the buttons
         would be two more targets on a small screen. Without an editor the trash
         is the only way to remove, so it stays — at the card's top right, lit. */
      stack: canOpen ? "hidden" : "trail",
      onBands: true,
      render: (line) => (
        <LineActions
          id={getLineId(line)}
          label={labelOf(line)}
          onEdit={canOpen && isLine(line) && !isLocked(line) ? lineActions.onEdit : undefined}
          onRemove={canRemove ? lineActions.onRemove : undefined}
        />
      ),
    });
  }

  /* In place, «add» is the table's own row under the grid: where the line will appear. */
  const addButtons =
    canAdd && !inline ? (
      <span className="flex items-center gap-2">
        {otherAdds.map((other) => (
          <Button key={other.label} role="ghost" size="sm" onClick={other.onAdd}>
            {other.label}
          </Button>
        ))}
        <Button role="secondary" size="sm" icon={Plus} onClick={add} data-line-add="">
          {addLabel ?? copy.lines.add}
        </Button>
      </span>
    ) : null;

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
          <Empty align="start" sentence={copy.lines.empty} />
        ) : (
          <div className="flex min-w-0 flex-col gap-2">
            <LineItemsBar search={search} columns={columnControl} add={addButtons} />
            <EditableTable<T>
              rows={search.shown}
              columns={gridColumns}
              getRowId={getLineId}
              empty={
                lines.length === 0
                  ? copy.lines.empty
                  : fillCopy(copy.lineItems.noMatch, { query: search.query.trim() })
              }
              layout={layout}
              onAdd={inline && newLine !== undefined ? () => addInPlace(newLine) : undefined}
              addLabel={inline ? (addLabel ?? copy.lines.add) : undefined}
              adds={tableAdds.length === 0 ? undefined : tableAdds}
              bands={
                structure === undefined
                  ? undefined
                  : gridBands(structure, columns, canChange, copy)
              }
              flag={flag}
              cellState={cellState}
              rowState={rowState}
              onReorder={read ? undefined : onReorder}
              onPasteGrid={read || onPasteLines === undefined ? undefined : pasteLines}
              onDiscard={inline || bandAdds.length > 0 ? onRemove : undefined}
              onOpen={canOpen ? openLine : undefined}
              onChange={
                canChange && columns.some((column) => column.edit !== undefined)
                  ? onChange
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

        {editor === undefined ? null : (
          <LineEditorDialog
            line={lineEditor}
            editor={editor}
            context={context}
            labelOf={labelOf}
            onRemove={canRemove ? removeLine : undefined}
          />
        )}
      </section>
    </FieldBoundary>
  );
}

/** Which of the optional columns are on screen: the owner's choice, or this block's own. */
function useLineColumns<T>(
  columns: LineItemsProps<T>["columns"],
  visibleIds: LineItemsProps<T>["visibleColumnIds"],
  onVisibleIdsChange: LineItemsProps<T>["onVisibleColumnIdsChange"],
) {
  const specs = useMemo<ColumnSpec[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        label: column.header,
        optional: column.optional === true,
        defaultHidden: column.defaultHidden,
      })),
    [columns],
  );
  return useColumnControl(specs, { visibleIds, onVisibleIdsChange });
}

/**
 * Where the focus goes when a line is removed: the button that was pressed is gone with its
 * row, and focus falling to the page is losing the place.
 */
function useFocusAfterRemoval(lines: readonly unknown[]) {
  const root = useRef<HTMLDivElement>(null);
  /* `undefined`: nothing was removed. `null`: no line is left to take it. */
  const next = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const id = next.current;
    next.current = undefined;
    if (id === undefined || root.current === null) return;
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    /* The next line's first button on a desk; on a phone its card, which has none. */
    const line =
      id === null
        ? null
        : (find(`[data-line="${CSS.escape(id)}"] button`) ??
          find(`[data-row-id="${CSS.escape(id)}"]`));
    (line ?? find("[data-line-add]"))?.focus();
  }, [lines]);

  return [
    root,
    (id: string | null) => {
      next.current = id;
    },
  ] as const;
}
