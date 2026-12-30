"use client";

import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { bareCell } from "@sincpro/web-ui/primitives/table/bareCell";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import { EditRow, firstControl, settle } from "@sincpro/web-ui/primitives/table/EditRow";
import type { ColumnPlaces } from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { Plus } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";

/* ==================================================================== *
 *  A NEW RECORD WRITTEN IN THE LIST (`DataTable`'s `create`).
 *
 *  Odoo's editable list: «Add» puts a row at the bottom with a control in each column that
 *  declared an `input`, the focus on the first one, and the record is written where it will
 *  live. The rows that already exist keep their own way — one cell at a time through `edit` —,
 *  so the list does not lose its selection, its sorting, its grouping or its optional columns,
 *  which a table edited row by row (`EditableTable`) does not have.
 *
 *  The row being written is NOT part of the data: it does not exist yet, so it is neither sorted
 *  nor grouped — it stays at the bottom, where it was asked for. Its keys are `EditableTable`'s,
 *  the same `EditRow`: `Enter` or leaving the row saves it, `Escape` drops it, a row left
 *  untouched is dropped, and `Tab` past its last control saves it and starts the next one —
 *  twenty records off a paper list without the mouse.
 * ==================================================================== */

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

/** The record being written, from «add» to the moment it is saved or dropped. */
export type DraftSession<T> = {
  readonly draft: T | null;
  readonly row: RefObject<HTMLElement | null>;
  readonly addButton: RefObject<HTMLButtonElement | null>;
  start: () => void;
  change: (next: T) => void;
  /** Saves what was written, or drops the row when nothing was. `refocus`: by the keyboard, so
   *  the focus goes back to «add». */
  leave: (refocus: boolean) => void;
  cancel: () => void;
  /** Saves it and starts the next. `false` when nothing was written: «I am done». */
  saveAndStart: () => boolean;
};

export function useDraftSession<T>(create: DataTableCreate<T> | undefined): DraftSession<T> {
  const draft = create?.draft ?? null;
  /* A row is left with what its last control writes as it is left: the draft of this render is the
     one before it. */
  const latest = useLatest(create);
  const row = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  /* Whether anything was written in the draft: leaving a blank one drops it. */
  const touched = useRef(false);
  /* «add» is hidden while writing: the focus goes back to it once it is there again. */
  const backToAdd = useRef(false);
  const writing = draft !== null;
  /* How many were started. With `Tab` the next draft replaces the saved one without
     ever being `null`, so `writing` alone would not say a new record began. */
  const [started, setStarted] = useState(0);

  /* A draft that appears takes the focus on its first control — «add» is a request to
     write, not to look for where to. */
  useEffect(() => {
    if (!writing) {
      if (backToAdd.current) addButton.current?.focus();
      backToAdd.current = false;
      return;
    }
    touched.current = false;
    const node = row.current;
    if (node !== null) (firstControl(node) ?? node).focus();
  }, [writing, started]);

  const start = () => {
    setStarted((now) => now + 1);
    create?.onStart();
  };
  return {
    draft,
    row,
    addButton,
    start,
    change: (next) => {
      touched.current = true;
      create?.onChange(next);
    },
    leave: (refocus) => {
      if (refocus) settle(row.current);
      const now = latest.current;
      if (now === undefined || now.draft === null) return;
      backToAdd.current = refocus;
      if (touched.current) now.onCommit(now.draft);
      else now.onCancel();
    },
    cancel: () => {
      backToAdd.current = true;
      create?.onCancel();
    },
    saveAndStart: () => {
      if (draft === null || !touched.current) return false;
      settle(row.current);
      const now = latest.current;
      if (now !== undefined && now.draft !== null) now.onCommit(now.draft);
      start();
      return true;
    },
  };
}

/* A cell of the row being written: the table's cell, washed like an edited row. */
const DRAFT_CELL =
  "border-b border-line bg-primary/5 px-3 py-1 align-middle text-meta text-ink";
const DRAFT_PINNED =
  "sticky z-1 bg-ui-table-row before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-primary/5";

const nothing = () => {};

/** The record being written, as the last row of the table. */
export function DraftRow<T>({
  draft,
  session,
  columns,
  places,
  hasActions,
}: {
  draft: T;
  session: DraftSession<T>;
  columns: readonly DataColumn<T>[];
  places: ColumnPlaces;
  /** A row has one more cell after its last column: its actions. */
  hasActions: boolean;
}) {
  return (
    <EditRow
      as="tr"
      id={"\u0000draft"}
      handlers={{
        onDrawn: (_, node) => {
          session.row.current = node;
        },
        onStart: nothing,
        onCommit: (_, refocus) => session.leave(refocus),
        onCancel: session.cancel,
        onMove: nothing,
        onFocusRow: nothing,
        /* Past the last control: saved, and the next one started. Backwards, the browser's way. */
        onTabOut: (_, direction) => direction === "next" && session.saveAndStart(),
      }}
      isOperable
      isEditing
      isTabStop={false}
      className="group/row"
    >
      {places.lead.map((place, at) => (
        <td key={at} {...bareCell(DRAFT_CELL, place, DRAFT_PINNED)} />
      ))}
      {columns.map((column, index) => (
        <td
          key={column.id}
          data-edit={column.input === undefined ? undefined : ""}
          {...bareCell(
            mergeClasses(DRAFT_CELL, column.numeric === true && "text-right tabular-nums"),
            places.columns[index],
            DRAFT_PINNED,
          )}
        >
          {column.input?.(draft, session.change) ?? null}
        </td>
      ))}
      {hasActions ? <td className={DRAFT_CELL} /> : null}
    </EditRow>
  );
}

/** «Add», under the table and as text, like `EditableTable`'s: what is about to happen is one
 *  more row right above it. Hidden while a record is being written — one at a time; `Tab` past
 *  the last control starts the next. */
export function AddRecord<T>({
  session,
  label,
}: {
  session: DraftSession<T>;
  label: string;
}) {
  if (session.draft !== null) return null;
  return (
    <div className="px-1 py-0.5">
      <button
        ref={session.addButton}
        type="button"
        onClick={session.start}
        className="flex w-full items-center gap-1.5 rounded-control px-3 py-1 text-left text-meta text-primary transition-colors duration-(--duration-instant) hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
      >
        <Plus className="size-(--size-icon-sm)" strokeWidth={2.5} aria-hidden />
        {label}
      </button>
    </div>
  );
}
