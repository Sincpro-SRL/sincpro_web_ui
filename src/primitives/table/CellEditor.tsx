"use client";

import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { Pencil } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { Dialog } from "react-aria-components";

/* ==================================================================== *
 *  CELL EDITOR — change one value of a list without leaving the list.
 *
 *  Context: the salesperson of an invoice, its due date, its stage. Opening the record to
 *  change one field and coming back is three screens for one value, and the person loses
 *  the row they were on. Odoo answers it with the editable list; this is the step before it:
 *  the list stays a list, and ONE cell opens a small popover with the right control —
 *  a `Picker`, a `Calendar`, a `Select` — anchored to the cell, the way a date picker opens
 *  its calendar under its field.
 *
 *  ── The cell IS the button ──────────────────────────────────────────
 *
 *  The whole drawing of the cell is the trigger, not a pencil on its side: the target is
 *  the value the eye is already on (Fitts), and a column of twelve pencils is noise. The
 *  pencil only appears where the pointer or the keyboard is — on hover and on visible
 *  focus — the same rule `RowActions` follows: an affordance without a subject yet is not
 *  shown. That is also why an editable column must not draw links: they would be a button
 *  inside a button.
 *
 *  ── One popover for the whole table ─────────────────────────────────
 *
 *  A cell is only a button (`EditableCell`): one editor is open at a time, so the table keeps
 *  which one and draws it once (`CellEditorPopover`), anchored to the cell that was pressed —
 *  eighty rows had eighty popovers waiting to be opened.
 *
 *  React Aria's `Popover` + `Dialog`: Escape and a click outside close it, and the
 *  focus goes back to the cell it came from, so the keyboard continues down the column.
 *  What commits is the editor's own gesture (choosing a person, pressing a day), and then
 *  it calls `done`. Closing without that gesture changes nothing — Escape is «cancel».
 *
 *  The button's name is the verb plus the value («Editar vencimiento 15/11/2026»): the
 *  value alone does not say it can be changed, the verb alone does not say what it is.
 * ==================================================================== */

/** The first control of the editor gets the focus, unless the editor already placed it
 *  (a `Calendar` with `autoFocus`). Arriving in a popover with the focus on its frame is one
 *  extra Tab before the first key does anything. */
function useFocusFirst(scope: { current: HTMLElement | null }) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const root = scope.current;
      if (root === null) return;
      const active = document.activeElement;
      if (active !== null && active !== root && root.contains(active)) return;
      for (const selector of [
        "input:not([disabled])",
        /* A calendar: the day the keyboard is on, not the «previous month» arrow. */
        '[role="grid"] [tabindex="0"]',
        "button:not([disabled])",
        '[tabindex="0"]',
      ]) {
        const target = root.querySelector<HTMLElement>(selector);
        if (target !== null) {
          target.focus();
          return;
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [scope]);
}

/** The cell being changed in place. */
export type CellEdit = {
  readonly row: string;
  readonly column: string;
  /** `false` while its popover fades: it closes with what it was showing. */
  readonly open: boolean;
};

/** Which cell of a table is being changed: one at a time. */
export function useCellEdit() {
  const [edit, setEdit] = useState<CellEdit | null>(null);
  const cell = useRef<HTMLElement | null>(null);
  const id = useId();
  return {
    edit,
    /** The cell's button: where the popover hangs from, and where the focus goes back. */
    cell,
    /** The popover's id, for the button that opens it. */
    id,
    start: (row: string, column: string, button: HTMLElement) => {
      cell.current = button;
      setEdit({ row, column, open: true });
    },
    close: () => setEdit((now) => (now === null ? null : { ...now, open: false })),
    /** Its cell is gone, or cannot be changed any more: there is nothing to go back to. */
    drop: () => setEdit(null),
  };
}

/** The editor, mounted while it is open: it is asked for what to draw then, not before. */
function EditorDialog({
  id,
  label,
  editor,
  onDone,
}: {
  id: string;
  label: string;
  editor: (done: () => void) => ReactNode;
  onDone: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useFocusFirst(ref);
  return (
    <Dialog
      ref={ref}
      id={id}
      aria-label={label}
      className="max-h-[inherit] max-w-sm min-w-56 overflow-auto p-2 outline-0"
    >
      {editor(onDone)}
    </Dialog>
  );
}

/** The editor of the cell that was pressed. Internal to the table, like `EditableCell`. */
export function CellEditorPopover({
  id,
  label,
  cell,
  numeric,
  open,
  onClose,
  editor,
}: {
  id: string;
  /** The verb and the column: «Editar vencimiento». */
  label: string;
  cell: RefObject<HTMLElement | null>;
  numeric: boolean;
  open: boolean;
  onClose: () => void;
  editor: (done: () => void) => ReactNode;
}) {
  return (
    <Popover
      triggerRef={cell}
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      placement={numeric ? "bottom end" : "bottom start"}
    >
      <EditorDialog id={id} label={label} editor={editor} onDone={onClose} />
    </Popover>
  );
}

/**
 * One cell of a `DataTable` that edits in place: its drawing is a button, and a press asks the
 * table to open the column's editor under it.
 *
 * Internal to the table family: a column asks for it with `DataColumn.edit`.
 */
export function EditableCell({
  label,
  numeric,
  editor,
  onEdit,
  children,
}: {
  /** The verb and the column: «Editar vencimiento». Names the button and the popover. */
  label: string;
  numeric: boolean;
  /** The id of its editor, while it is the one open. */
  editor: string | undefined;
  onEdit: (cell: HTMLElement) => void;
  children: ReactNode;
}) {
  return (
    <div className="-mx-1 min-w-0">
      <button
        type="button"
        aria-expanded={editor !== undefined}
        aria-controls={editor}
        onClick={(event) => {
          /* The row may open its record on click; changing one cell must not also open it. */
          event.stopPropagation();
          /* Where the popover gives the focus back: Safari does not focus a pressed button. */
          event.currentTarget.focus();
          onEdit(event.currentTarget);
        }}
        className={`group/edit flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-mark px-1 text-inherit outline-0 outline-offset-2 outline-primary transition-colors duration-(--duration-instant) hover:bg-ink/6 focus-visible:outline-2 active:bg-ink/10 aria-expanded:bg-primary/8 forced-colors:outline-[Highlight] ${
          numeric ? "flex-row-reverse text-right" : "text-left"
        }`}
      >
        {/* Named by what it shows, with the verb read first («Editar vencimiento
            15/11»): a name that is not the visible text hides it from voice control. */}
        <span className="sr-only">{`${label} `}</span>
        <span className="min-w-0 flex-1 truncate">{children}</span>
        <Pencil
          aria-hidden
          strokeWidth={2}
          className="size-(--size-icon-sm) shrink-0 text-muted opacity-0 transition-opacity duration-(--duration-instant) group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100 group-aria-expanded/edit:opacity-100"
        />
      </button>
    </div>
  );
}
