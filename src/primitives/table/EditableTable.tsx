"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { FieldBoundary } from "@sincpro/web-ui/foundations/form";
import { useNarrowBox } from "@sincpro/web-ui/foundations/narrowBox";
import { useShortcutGroup } from "@sincpro/web-ui/foundations/shortcut";
import { useScrollBox } from "@sincpro/web-ui/foundations/sticky";
import { AddLines } from "@sincpro/web-ui/primitives/table/AddLines";
import { type DrawnLines, entryKey } from "@sincpro/web-ui/primitives/table/drawnLines";
import {
  lineEntries,
  sectionLines,
  stackPlaces,
} from "@sincpro/web-ui/primitives/table/editRules";
import type { EditableTableProps } from "@sincpro/web-ui/primitives/table/editTypes";
import { gridGestures } from "@sincpro/web-ui/primitives/table/gridGestures";
import { LineCards } from "@sincpro/web-ui/primitives/table/LineCards";
import { LineGrid } from "@sincpro/web-ui/primitives/table/LineGrid";
import type { LineState } from "@sincpro/web-ui/primitives/table/LineRow";
import { useRowWindow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { useRowEditing } from "@sincpro/web-ui/primitives/table/useRowEditing";
import { useUndrawnNotes } from "@sincpro/web-ui/primitives/table/useUndrawnNotes";
import { useMemo } from "react";

/* ==================================================================== *
 *  EDITABLE TABLE — the list you write inside of.
 *
 *  It is the pattern of the lines of a document: the lines of an invoice, the
 *  products of a sales order, the installments of a payment term. Up to now that was solved
 *  by opening one dialog per line, and editing six lines was six dialogs — with
 *  the table covered up right when what you need is to compare the line you are
 *  writing with the ones above it.
 *
 *  ── You edit the ROW, not the cell ──────────────────────────────────
 *
 *  Touching a row puts the whole thing into editing; the rest stays in reading
 *  mode. It is the decision that separates this from a spreadsheet, and it is
 *  deliberate:
 *
 *    · a line is a UNIT —a method without its column means nothing—, so
 *      committing it piece by piece leaves states that do not exist;
 *    · with every cell editable at once, the table is a wall of boxes and
 *      cannot be read;
 *    · and the tab key walks the row, which is how you actually enter data.
 *
 *  ── Leaving the row commits ─────────────────────────────────────────
 *
 *  There is no accept button per line. `Escape` cancels —the row goes back to
 *  what it said before you touched it—, and clicking outside, tabbing out of it
 *  or `Enter` commits. One button per row is N buttons saying the same thing as
 *  the one below, and whoever enters ten lines presses them ten times for nothing.
 *
 *  ── The keyboard route ──────────────────────────────────────────────
 *
 *  Rows are ONE stop in the tab order (a roving tab index, the grid pattern):
 *  twenty lines are not twenty tab presses to get past the table. Up and down
 *  arrows walk the rows, `Enter` or `F2` opens the focused row and puts the focus
 *  on its first control, `Tab` walks that row's controls, and `Enter` / `Escape`
 *  close it with the focus back on the row — so the next arrow press goes on from
 *  where you were. A read-only table (no `onChange`) has no stops at all: there
 *  is nothing to do on its rows.
 *
 *  `Tab` past the last control of the row does not fall out of the table: it
 *  commits the row and opens the NEXT one on its first control, and `Shift+Tab`
 *  before the first opens the previous one on its last — the way lines are
 *  entered, one after the other, without the mouse. Past the last row it adds
 *  one (when the table adds); past a row just added and still blank it leaves
 *  the table, or a held `Tab` would print blank lines forever.
 *
 *  ── Adding is writing, not one more click ───────────────────────────
 *
 *  «Add a line» puts the new row ALREADY OPEN, with the focus on its first
 *  control — Odoo's `editable="bottom"`. A blank row that has to be clicked
 *  before it can be written in is a step that says nothing. For that the table
 *  needs to know which row is the new one: `onAdd` returns its id (or a promise
 *  of it, when the backend makes the record). And a row added and left without
 *  a single change —`Escape`, or walking away— is taken back (`onDiscard`): a
 *  line nobody wrote in is not a line. `Escape` on an added row discards it
 *  even if it was written in, the way cancelling a new record does.
 *
 *  ── A warning about ONE row is drawn on that row (`flag`) ───────────
 *
 *  «Sin existencias» on line 3 is not news for the whole document: written at
 *  the top it says nothing about where. `flag` puts the system's `Flag` —
 *  a toned mark that opens its sentence — at the start of the row, before its
 *  first value, in the table and on the phone's card alike. Inside a record
 *  wide enough for a margin, the same sentence is also a card OUTSIDE the
 *  sheet, at the row's height (the field notes' `NoteCard`, see THE MARGIN in
 *  `RecordHeader`): the mark says WHERE, the card says WHAT, without a press.
 *
 *  ── Not every row is a line: sections and notes (`bands`) ──────────
 *
 *  A long document is read in parts: «Equipos», «Instalación», «Soporte»
 *  — Odoo's `display_type` rows. A SECTION heads the lines under it until the
 *  next one, and says what they add up to in the columns that add up (its
 *  `total`); a NOTE is a sentence between lines — «los precios incluyen el
 *  traslado». Both are rows of the same sequence, not a grouping: their place
 *  is where the person put them, and they are added, edited, walked with the
 *  keys and removed like any line. Their text spans the columns up to the
 *  first one that has something to say on that row (a section's total, or a
 *  column marked `onBands` — the row's buttons).
 *
 *  ── The header sticks the way `Table`'s does ────────────────────────
 *
 *  The box around the table is decided by `useScrollBox` (see `sticky.tsx`): no
 *  scroll container unless it has a height or does not fit, so inside a record
 *  the header sticks under the application bar and the rail; inside its own
 *  scroll box the sticky stack starts from zero. A hard-coded `overflow-auto`
 *  made every editable table its own scroller, and the header, still reading the
 *  page's `--sticky-top`, was pushed down over the first lines.
 *
 *  ── On a phone each row is a stacked card ───────────────────────────
 *
 *  Below `--container-handheld` (40rem) of its OWN box —a phone, a drawer, a
 *  narrow panel— a grid of five columns showed the first one and clipped the
 *  rest behind a horizontal scroll nobody discovers: an invoice line said its
 *  product and hid its amount, the one figure a person opens it for. There the
 *  table draws each row as a card instead:
 *
 *      Licencia de usuario adicional                         [trail]
 *      Por usuario y mes · LIC-USR
 *      12 × Bs. 120,00 · desc. 10 %                    Bs. 1.296,00
 *
 *  the TITLE on top, one DETAIL line under it, muted, and the AMOUNT at the
 *  right of that line, in ink. Where each column goes is said on the column
 *  (`stack`), and how it reads in the detail line too (`brief`): a quantity
 *  reads «12 × Bs. 120,00», not «Cantidad 12». The defaults need nothing —
 *  the first column is the title, the last numeric one the amount, the rest
 *  detail— so a table that declares nothing still reads on a phone.
 *
 *  It needs two renderings —a card cannot be a `<tr>` without some browser
 *  dropping the table's semantics— so the box is measured (`ResizeObserver`,
 *  before paint) and only ONE is mounted: never a table and a list both in the
 *  accessibility tree. The keyboard model is the same in both: one tab stop,
 *  arrows, `Enter` / `F2`, `Escape` puts the row back. A card being edited
 *  shows its controls under it, each with the column's name above it. A
 *  consumer that edits the whole row in a form of its own (`LineItems`' dialog,
 *  a bottom sheet on a phone) passes `onOpen`, and pressing the card opens that
 *  instead: three number boxes squeezed into a card are worse than a real form.
 *
 *  ── This file is the frame ──────────────────────────────────────────
 *
 *  What each line says is read once (`editLine`) and drawn by its row (`LineGrid`) or its card
 *  (`LineCards`), again only when it says something else. Which row is being written, and where
 *  the keys go from it, is `useRowEditing`'s; what a paste and Ctrl/⌘+D do, `gridGestures`'.
 * ==================================================================== */

/**
 * A table whose rows are edited in place, one row at a time.
 *
 * Mouse: touching a row opens it. Keyboard: the rows are one tab stop, the arrows walk
 * them, `Enter` / `F2` open one, `Tab` walks its controls, `Enter` commits and `Escape`
 * puts the row back as it was; both return the focus to the row. Leaving the row
 * (click outside, tabbing past its last control) commits.
 *
 * Narrower than `--container-handheld`, each row is a stacked card (see the file's
 * header): the same keys, and `onOpen` —when given— instead of editing in place.
 */
export function EditableTable<T>(props: EditableTableProps<T>) {
  const {
    rows,
    columns,
    getRowId,
    grouping,
    bands,
    height,
    layout = "auto",
    adds = [],
    onAdd,
    onChange,
    onOpen,
    onRemove,
    onReorder,
    onPasteGrid,
  } = props;
  const copy = useUiCopy();
  const box = useScrollBox<HTMLDivElement>(height === undefined ? {} : { height });
  const { box: frame, isNarrow } = useNarrowBox<HTMLDivElement>({
    isAsked: layout === "auto",
  });
  const isStacked = layout === "stacked" || isNarrow;

  const bandOf = (row: T) => bands?.kind(row) ?? null;
  const isLocked = (row: T) => props.rowState?.(row)?.readonly === true;
  const entries = useMemo(() => lineEntries(rows, grouping), [rows, grouping]);
  const order = useMemo(
    () => entries.flatMap((entry) => (entry.kind === "row" ? [getRowId(entry.row)] : [])),
    [entries, getRowId],
  );

  /* Past a few hundred rows only the ones in view are drawn — see `rowWindow.tsx`. The window
     counts what is DRAWN — group bands included, folded rows left out. The cards of a phone are
     not windowed: a phone does not hold a document of two thousand lines being written. */
  const view = useRowWindow({
    count: isStacked ? 0 : entries.length,
    getKey: (index) => {
      const entry = entries[index];
      return entry === undefined ? String(index) : entryKey(entry, getRowId);
    },
  });

  const isEditable = onChange !== undefined;
  /* A card that opens the consumer's form is operable even with nothing to edit in
     place: it has a tab stop, takes Enter and answers a press. */
  const opensInForm = isStacked && onOpen !== undefined;
  const editing = useRowEditing<T>({
    ...props,
    order,
    isLocked,
    opensInForm: (row) => opensInForm && bandOf(row) === null,
    reveal: (id) =>
      view.reveal(
        entries.findIndex((entry) => entry.kind === "row" && getRowId(entry.row) === id),
      ),
  });
  useUndrawnNotes({
    table: props,
    entries,
    drawn: view.on ? new Set(view.rows.map((slot) => slot.index)) : null,
    isBand: (row) => bandOf(row) !== null,
    reveal: view.reveal,
  });
  const gestures = gridGestures({ table: props, entries, bandOf, editing });
  const hasFill = isEditable && columns.some((column) => column.fill !== undefined);
  useShortcutGroup(
    isEditable
      ? {
          title: copy.shortcuts.editing,
          shortcuts: [
            { label: copy.shortcuts.edit, keys: ["Enter", "F2"] },
            { label: copy.shortcuts.nextCell, keys: "Tab" },
            { label: copy.shortcuts.finish, keys: "Enter" },
            { label: copy.shortcuts.undo, keys: "Escape" },
            ...(hasFill ? [{ label: copy.shortcuts.fill, keys: "Mod+D" }] : []),
            ...(onReorder === undefined
              ? []
              : [{ label: copy.shortcuts.move, keys: ["Alt+ArrowUp", "Alt+ArrowDown"] }]),
          ],
        }
      : undefined,
  );

  const stateOf = (row: T): LineState => {
    const id = getRowId(row);
    return {
      id,
      words: copy,
      handlers: editing.handlers,
      isOperable: isEditable || opensInForm,
      isEditing: editing.editing === id,
      isLocked: isLocked(row),
      isTabStop: editing.tabStop === id,
      isRemovable: onRemove !== undefined,
    };
  };
  const lines: DrawnLines<T> = {
    entries,
    places: stackPlaces(columns),
    sections: useMemo(
      () => (bands === undefined ? null : sectionLines(rows, getRowId, bands.kind)),
      [rows, bands, getRowId],
    ),
    bandOf,
    stateOf,
    writerOf: ({ id, isEditing, isLocked: isRead }) =>
      isEditable && isEditing && !isRead ? editing.writerOf(id) : null,
  };

  return (
    /* A collection is many controls, each named by its column: no enclosing `Field`
       reaches inside (see `FieldBoundary`). */
    <FieldBoundary>
      <div
        ref={frame}
        className="min-w-0"
        onPasteCapture={
          onPasteGrid === undefined || !isEditable ? undefined : gestures.onPaste
        }
        onKeyDownCapture={hasFill ? gestures.onKeyDown : undefined}
      >
        {/* When this box is a scroll container and when it is not is decided by
          `useScrollBox`, exactly as in `Table`: the header sticks to the page while
          the table fits, and to the box when the box scrolls. */}
        <div
          ref={box.ref}
          tabIndex={box.tabIndex}
          className={`min-w-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${box.className}`}
          style={box.style}
        >
          {isStacked ? (
            <LineCards table={props} lines={lines} opensInForm={opensInForm} />
          ) : (
            <LineGrid
              table={props}
              lines={lines}
              view={view}
              order={order}
              isEditable={isEditable}
            />
          )}
        </div>
        {onAdd === undefined && adds.length === 0 ? null : (
          <AddLines
            button={editing.addButton}
            label={props.addLabel ?? copy.editable.add}
            onAdd={onAdd}
            adds={adds}
            add={editing.add}
          />
        )}
      </div>
    </FieldBoundary>
  );
}
