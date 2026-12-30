"use client";

import { useLatest } from "@sincpro/web-ui/foundations/latest";
import {
  type EditRowHandlers,
  firstControl,
  lastControl,
  type RowKey,
  settle,
} from "@sincpro/web-ui/primitives/table/EditRow";
import { tabTarget } from "@sincpro/web-ui/primitives/table/editRules";
import type { EditableTableProps, EditAdd } from "@sincpro/web-ui/primitives/table/editTypes";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

/* ==================================================================== *
 *  THE ROW BEING WRITTEN — which one it is, what it said before, where the keys go from it.
 *
 *  One row at a time, and the table keeps nothing of what is written: each change goes out at
 *  once (`onChange`) and comes back in `rows`. What is kept here is the row as it was when it
 *  was opened, so `Escape` can put it back, and whether it was just added, so leaving it blank
 *  takes it away.
 *
 *  What a row runs is ONE set of functions for the life of the table (`handlers`), by the id of
 *  the row, that read the latest of everything when something is pressed. That is what lets a
 *  row that says the same not be drawn again (`LineRow`).
 * ==================================================================== */

/** What a row of the table runs, by its id. */
export type EditHandlers = EditRowHandlers & {
  readonly onRemove: (id: string) => void;
};

/** The row that was opened, as it was then. */
type OpenedRow<T> = {
  readonly id: string;
  readonly row: T;
  /** It was just added: abandoned, it goes away. */
  readonly isNew: boolean;
  /** Whether a control wrote in it since: a cancel without changes changes nothing. */
  isTouched: boolean;
};

export type RowEditing<T> = {
  /** The row being written. */
  readonly editing: string | null;
  /** The row that holds the one tab stop of the body: the last one focused. */
  readonly tabStop: string | null;
  readonly addButton: RefObject<HTMLButtonElement | null>;
  /** Adds a row and opens it: the one whose id `make` answers, now or later. */
  add: (make: EditAdd["onAdd"] | undefined) => void;
  /** What a control of row `id` writes with. */
  writerOf: (id: string) => (next: T) => void;
  readonly handlers: EditHandlers;
};

export function useRowEditing<T>(
  table: Pick<
    EditableTableProps<T>,
    "rows" | "getRowId" | "onChange" | "onRemove" | "onAdd" | "onDiscard" | "onOpen"
  > & {
    /** The rows' ids in the order they are drawn: what the arrows walk. */
    order: readonly string[];
    /** Read, not written. */
    isLocked: (row: T) => boolean;
    /** The row is written in a form of the consumer's (`onOpen`), not in its place. */
    opensInForm: (row: T) => boolean;
    /** Brings a row that is not drawn into the window. */
    reveal: (id: string) => void;
  },
): RowEditing<T> {
  const { rows, getRowId, order } = table;
  const latest = useLatest(table);
  const [editing, setEditing] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  /* The id `onAdd` answered, until that row shows up in `rows` and can be opened. */
  const [arriving, setArriving] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const opened = useRef<OpenedRow<T> | null>(null);
  /* The keyboard opened the row: its first control — or its last, coming back with `Shift+Tab` —
     takes the focus once the controls exist. A click opens it without moving the focus. */
  const focusOnceOpen = useRef<{ id: string; at: "first" | "last" } | null>(null);
  /* A jump (`Home`, `End`) past what the window draws: the row takes the focus once it is. */
  const focusOnceDrawn = useRef<string | null>(null);

  const gestures = useMemo(() => {
    /* Keyed by the row: a commit that arrives late (the blur of the row you clicked away from)
       must not close the row the click just opened. */
    const close = (id: string) => setEditing((current) => (current === id ? null : current));

    const open = (
      id: string,
      row: T,
      { focus, isNew = false }: { focus: "first" | "last" | null; isNew?: boolean },
    ) => {
      const { isLocked, opensInForm, onOpen } = latest.current;
      setActive(id);
      /* A row just added is written where it appeared, card or not: it was added in place
         precisely so that it would not open somewhere else. */
      if (!isNew && opensInForm(row)) {
        onOpen?.(id);
        return;
      }
      /* Read, not written: the row keeps the focus and opens nothing. */
      if (isLocked(row)) return;
      opened.current = { id, row, isNew, isTouched: false };
      focusOnceOpen.current = focus === null ? null : { id, at: focus };
      setEditing(id);
    };

    /* A row added and abandoned goes away. `true` when it did. */
    const discard = (id: string, onlyUntouched: boolean): boolean => {
      const { onDiscard } = latest.current;
      const was = opened.current;
      if (was?.id !== id || !was.isNew || onDiscard === undefined) return false;
      if (onlyUntouched && was.isTouched) return false;
      opened.current = null;
      close(id);
      onDiscard(id);
      return true;
    };

    const commit = (id: string, refocus: boolean) => {
      /* FIRST: with its only number not written yet, a new row would look untouched. */
      if (refocus) settle(nodes.current.get(id));
      if (discard(id, true)) {
        if (refocus) addButton.current?.focus();
        return;
      }
      if (opened.current?.id === id) opened.current = null;
      close(id);
    };

    const cancel = (id: string) => {
      /* The focus goes back to the row FIRST: a control that writes its value on blur (a number
         field) writes it now, and the old row is put back after it, not before. */
      nodes.current.get(id)?.focus();
      if (discard(id, false)) {
        /* The row is gone with the focus in it: «add» is where it came from. */
        addButton.current?.focus();
        return;
      }
      const was = opened.current;
      opened.current = null;
      if (was?.id === id && was.isTouched) latest.current.onChange?.(id, was.row);
      close(id);
    };

    const add = (make: EditAdd["onAdd"] | undefined) => {
      const made = make?.();
      if (typeof made === "string") setArriving(made);
      else if (made instanceof Promise) {
        void made.then((id) => {
          if (typeof id === "string") setArriving(id);
        });
      }
    };

    const tabOut = (from: string, direction: "next" | "prev"): boolean => {
      const table = latest.current;
      const was = opened.current;
      const byId = new Map(table.rows.map((row) => [table.getRowId(row), row]));
      /* `Tab` walks the rows that can be written: a locked one is passed over, as a read-only
         field is in a form. */
      const writable = table.order.filter((id) => {
        const row = byId.get(id);
        return id === from || row === undefined || !table.isLocked(row);
      });
      const target = tabTarget(writable, from, direction, {
        canAdd: table.onAdd !== undefined,
        blank: was?.id === from && was.isNew && !was.isTouched,
      });
      if (target.kind === "leave") return false;
      settle(nodes.current.get(from));
      commit(from, false);
      /* The rows as what was just written left them. */
      const { rows, getRowId, onAdd } = latest.current;
      if (target.kind === "add") {
        add(onAdd);
        return true;
      }
      const row = rows.find((one) => getRowId(one) === target.id);
      if (row === undefined) return false;
      open(target.id, row, { focus: direction === "next" ? "first" : "last" });
      return true;
    };

    const move = (from: string, key: RowKey) => {
      const { order: ids, reveal } = latest.current;
      const at = ids.indexOf(from);
      const last = ids.length - 1;
      const id = ids[key === "Home" ? 0 : key === "End" ? last : stepFrom(at, key, last)];
      if (id === undefined) return;
      setActive(id);
      const node = nodes.current.get(id);
      if (node !== undefined) {
        node.focus();
        return;
      }
      focusOnceDrawn.current = id;
      reveal(id);
    };

    const handlers: EditHandlers = {
      onDrawn: (id, node) => {
        if (node === null) nodes.current.delete(id);
        else nodes.current.set(id, node);
      },
      onStart: (id, viaKeyboard) => {
        const table = latest.current;
        const row = table.rows.find((one) => table.getRowId(one) === id);
        if (row !== undefined) open(id, row, { focus: viaKeyboard ? "first" : null });
      },
      onCommit: commit,
      onCancel: cancel,
      onMove: move,
      onFocusRow: setActive,
      onTabOut: tabOut,
      onRemove: (id) => latest.current.onRemove?.(id),
    };
    return {
      open,
      add,
      handlers,
      /* What a control writes, marking the row as touched for `Escape`. */
      write: (id: string, next: T) => {
        if (opened.current?.id === id) opened.current.isTouched = true;
        latest.current.onChange?.(id, next);
      },
    };
  }, [latest]);

  /* The added row is opened the render it appears in — which may be this one, or the one after
     the backend answered. */
  useEffect(() => {
    if (arriving === null) return;
    const row = rows.find((one) => getRowId(one) === arriving);
    if (row === undefined) return;
    setArriving(null);
    gestures.open(arriving, row, { focus: "first", isNew: true });
  }, [arriving, rows, getRowId, gestures]);

  /* The focus a row is waiting for. On every render and not on `editing` alone: a row outside
     the window shows up a render or two after it was asked for. */
  useEffect(() => {
    const target = focusOnceOpen.current;
    if (target !== null && target.id === editing) {
      const node = nodes.current.get(target.id);
      if (node === undefined) {
        latest.current.reveal(target.id);
        return;
      }
      focusOnceOpen.current = null;
      const control = target.at === "last" ? lastControl(node) : firstControl(node);
      (control ?? node).focus();
      return;
    }
    const waiting = focusOnceDrawn.current;
    const node = waiting === null ? undefined : nodes.current.get(waiting);
    if (node === undefined) return;
    focusOnceDrawn.current = null;
    node.focus();
  });

  return {
    editing,
    tabStop: active !== null && order.includes(active) ? active : (order[0] ?? null),
    addButton,
    add: gestures.add,
    writerOf: (id) => (next) => gestures.write(id, next),
    handlers: gestures.handlers,
  };
}

/** The row above or below, without leaving the table. */
function stepFrom(at: number, key: "ArrowDown" | "ArrowUp", last: number): number {
  return key === "ArrowDown" ? Math.min(at + 1, last) : Math.max(at - 1, 0);
}
