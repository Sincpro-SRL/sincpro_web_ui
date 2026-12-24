"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { GripVertical } from "lucide-react";
import {
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  ROW REORDER — a row dragged to its place, in any table that lists rows by hand.
 *
 *  Context: the lines of a document (`EditableTable`) and the records of an entity a person
 *  orders by hand (`DataTable`) are moved the SAME way: a grip at the start of the row,
 *  dragged — the row shows where it would land, a line over the row it goes in front of —
 *  or Alt + ↑ / ↓ on the grip. One gesture, one behaviour and one accessible story, so it
 *  lives here and each table only places the pieces: the grip in its first cell, the line on
 *  its cells, the handlers on its `tbody`, and `data-row-id` on each row (what the drag
 *  reads to know which row it is over).
 *
 *  The answer is ONE move — `onReorder(id, before)`, `before` the row it lands in front of,
 *  `null` for the end — and not the new order: that is what a drag is, and it stays true
 *  when the list is a page of a longer one.
 * ==================================================================== */

/** What a table wires to let its rows be moved. */
export interface RowReorder {
  /** Whether rows move: `onReorder` given and the table allows it (not grouped, not sorted). */
  readonly on: boolean;
  /** For the `tbody`: where a dragged row would land, and the drop. Empty when off. */
  readonly body: Pick<HTMLAttributes<HTMLElement>, "onDragOver" | "onDrop">;
  /** The landing line, for EVERY cell of row `id`: over it when the row lands in front of
   *  it, under it when it is the last one and the row goes to the end. */
  line: (id: string) => string;
  /** The grip of row `id`: the button, without its cell — each table draws its own. With
   *  `tabbable: false` it leaves the tab order (a grid that walks its rows with arrows). */
  grip: (id: string, options?: GripOptions) => ReactNode;
}

export type GripOptions = {
  tabbable?: boolean;
  /** What it moves, when it is not «the row»: a column of the columns panel. */
  label?: string;
  title?: string;
  /** Its keys, when the table gives it more than moving (`aria-keyshortcuts`). */
  keys?: string;
};

/* Over the row it goes in front of; under the last one for the end. Cells only: a border on
   a `tr` is not drawn in a separated table. */
const OVER = "border-t-2 border-t-primary";
const UNDER = "border-b-2 border-b-primary";

/** A grip at the start of each row that drags it, and Alt + ↑ / ↓ that moves it. `order` is
 *  the ids in the order they are drawn — every one, drawn by the row window or not. */
export function useRowReorder({
  order,
  onReorder,
  enabled = true,
}: {
  order: readonly string[];
  onReorder: ((id: string, before: string | null) => void) | undefined;
  /** The table's own conditions: off while grouped (the piles decide the order) or sorted
   *  by a column (a row dropped would jump back to where the sort puts it). */
  enabled?: boolean;
}): RowReorder {
  const copy = useUiCopy();
  const on = onReorder !== undefined && enabled;
  /* A ref and not state: `dragover` can arrive before React re-renders after `dragstart`. */
  const dragged = useRef<string | null>(null);
  /* `undefined` while nothing is dragged; `null` is «to the end». */
  const [landing, setLanding] = useState<string | null | undefined>(undefined);
  /* The row moved by keyboard, to give its grip the focus back: React moves the row's node
     and a focused node that is moved loses the focus. */
  const moved = useRef<{ id: string; was: string; body: HTMLElement } | null>(null);
  const signature = order.join("\u0000");

  useLayoutEffect(() => {
    const want = moved.current;
    /* Only once the order came back changed: `onReorder` may answer after a round trip. */
    if (want === null || want.was === signature) return;
    moved.current = null;
    const grip = want.body.querySelector<HTMLElement>(
      `tr[data-row-id="${CSS.escape(want.id)}"] [data-ui="table.grip"]`,
    );
    if (grip !== null && document.activeElement !== grip) grip.focus();
  }, [signature]);

  const after = (id: string) => order[order.indexOf(id) + 1] ?? null;
  const land = (id: string, before: string | null) => {
    if (before === id || before === after(id)) return;
    onReorder?.(id, before);
  };
  const end = () => {
    dragged.current = null;
    setLanding(undefined);
  };

  if (!on) return { on, body: {}, line: () => "", grip: () => null };

  const last = order[order.length - 1];
  return {
    on,
    body: {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (dragged.current === null) return;
        const tr = (event.target as HTMLElement).closest<HTMLElement>("tr[data-row-id]");
        const id = tr?.dataset["rowId"];
        /* Only the rows of `order`: a row being written, a pile, a spacer are not places. */
        if (tr === null || id === undefined || !order.includes(id)) return;
        event.preventDefault();
        const box = tr.getBoundingClientRect();
        setLanding(event.clientY < box.top + box.height / 2 ? id : after(id));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        event.preventDefault();
        if (dragged.current !== null && landing !== undefined) land(dragged.current, landing);
        end();
      },
    },
    line: (id) => (landing === id ? OVER : landing === null && id === last ? UNDER : ""),
    grip: (id, options) => (
      <button
        type="button"
        draggable
        data-ui="table.grip"
        aria-label={options?.label ?? copy.editable.reorder}
        title={options?.title ?? copy.editable.reorderHint}
        aria-keyshortcuts={options?.keys ?? "Alt+ArrowUp Alt+ArrowDown"}
        tabIndex={options?.tabbable === false ? -1 : undefined}
        /* The row may open on a click; the grip is not the row. */
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
          event.preventDefault();
          event.stopPropagation();
          const at = order.indexOf(id);
          const to =
            event.key === "ArrowUp"
              ? at > 0
                ? (order[at - 1] ?? null)
                : undefined
              : at < order.length - 1
                ? (order[at + 2] ?? null)
                : undefined;
          if (to === undefined) return;
          const body = event.currentTarget.closest("tbody");
          if (body !== null) moved.current = { id, was: signature, body };
          land(id, to);
        }}
        onDragStart={(event) => {
          event.dataTransfer.setData("text/plain", id);
          event.dataTransfer.effectAllowed = "move";
          const tr = event.currentTarget.closest("tr");
          if (tr !== null) event.dataTransfer.setDragImage(tr, 16, 16);
          dragged.current = id;
        }}
        onDragEnd={end}
        className="flex cursor-grab items-center rounded-control p-0.5 text-muted opacity-40 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing"
      >
        <GripVertical aria-hidden className="size-(--size-icon-sm)" strokeWidth={2} />
      </button>
    ),
  };
}
