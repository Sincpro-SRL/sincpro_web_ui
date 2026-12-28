"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import {
  clampColumnWidth,
  type ColumnLayout,
  resizeColumn,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  The columns' widths and pins, DRAWN.
 *
 *  Everything a cell needs is a CSS variable of the table — `--column-width-3`,
 *  `--column-left-3` — written on its box and read by every cell. So dragging an edge changes
 *  one variable and the browser lays the table out again: no row is rendered while the pointer
 *  moves, and the width is told once, when it is let go.
 *
 *  Where a pinned column starts is MEASURED (the sum of the ones before it), never computed
 *  from the widths: a column nobody widened takes what its content asks for, and only the
 *  browser knows how much that is.
 * ==================================================================== */

/** Where a cell of the table is: what `Th` and `Td` take in `place`. */
export type CellPlace = {
  readonly style?: CSSProperties;
  /** It stays at the left while the rest scrolls: it needs a ground of its own. */
  readonly pinned?: boolean;
  /** The last of the pinned ones: the line where the rest goes under. */
  readonly edge?: boolean;
  /** Somebody gave it a width: what does not fit is cut, not spilled over the next one. */
  readonly sized?: boolean;
};

const widthOf = (at: number) => `--column-width-${at}`;
const leftOf = (at: number) => `--column-left-${at}`;

export interface DrawnLayout {
  /** The variables, for the element that wraps the table (`display: contents`). */
  readonly box: { ref: (node: HTMLElement | null) => void; style: CSSProperties };
  /** Whether any column is pinned: the cells before them (the check, the grip) are too. */
  readonly pins: boolean;
  /** Where the cells of a row are, and its header's. The same objects while no width, pin or
   *  order changed: a row that says the same is not drawn again because of where it is. */
  readonly places: ColumnPlaces;
  /** The grip on the edge of the column's header, when the person can change its width. */
  handle: (index: number) => ReactNode;
}

/** `undefined`: where the table puts it, with the width its content asks for. */
type Place = CellPlace | undefined;

export type ColumnPlaces = {
  /** The cells before the first column — the grip, the check —, in order. */
  readonly lead: readonly Place[];
  readonly columns: readonly Place[];
  readonly headers: readonly Place[];
};

const stuck = (at: number): CSSProperties => ({ left: `var(${leftOf(at)}, 0px)` });

/** The places of a row's cells. `sized` says, column by column, which have a width; the first
 *  `pinned` ones stay at the left, and with them the `lead` cells before. */
function placesOf(lead: number, pinned: number, sized: readonly boolean[]): ColumnPlaces {
  /* With every column sized, a table wider than their sum shares the rest among all of them and
     none is as wide as it was left: the last one takes it. */
  const allSized = sized.length > 0 && sized.every(Boolean);
  const place = (index: number, header: boolean): Place => {
    const isPinned = index < pinned;
    const isSized = sized[index] === true;
    if (!isPinned && !isSized) return undefined;
    const width = `var(${widthOf(index)})`;
    const takesTheRest = allSized && index === sized.length - 1;
    return {
      style: {
        ...(isPinned ? stuck(lead + index) : {}),
        ...(!isSized
          ? {}
          : takesTheRest
            ? { minWidth: width }
            : header
              ? { width, minWidth: width, maxWidth: width }
              : { maxWidth: width }),
      },
      pinned: isPinned,
      edge: isPinned && index === pinned - 1,
      sized: isSized,
    };
  };
  return {
    lead: Array.from({ length: lead }, (_, at) =>
      pinned > 0 ? { style: stuck(at), pinned: true } : undefined,
    ),
    columns: sized.map((_, index) => place(index, false)),
    headers: sized.map((_, index) => place(index, true)),
  };
}

export function useColumnLayout({
  columns,
  lead,
  layout,
  onLayoutChange,
}: {
  /** Already in the person's order. */
  columns: readonly { readonly id: string; readonly header: string }[];
  /** How many cells a row has before its first column. */
  lead: number;
  layout: ColumnLayout | undefined;
  onLayoutChange: ((next: ColumnLayout) => void) | undefined;
}): DrawnLayout {
  const copy = useUiCopy();
  const node = useRef<HTMLElement | null>(null);
  /* The column being widened for the first time has no width of its own yet: it takes the one
     it is drawn with, and from there it follows the pointer. */
  const [holding, setHolding] = useState<{ id: string; width: number } | null>(null);
  const drag = useRef<{ from: number; width: number; now: number } | null>(null);

  const pinned = new Set(layout?.pinned ?? []);
  const pinnedCount = columns.filter((column) => pinned.has(column.id)).length;
  const pins = pinnedCount > 0;
  const widths = columns.map((column) =>
    holding?.id === column.id ? holding.width : layout?.widths?.[column.id],
  );
  /* Which columns have a width, as a text: what the places depend on, and not HOW wide. */
  const sized = widths.map((width) => (width === undefined ? "-" : "w")).join("");
  const places = useMemo(
    () =>
      placesOf(
        lead,
        pinnedCount,
        Array.from(sized, (one) => one === "w"),
      ),
    [lead, pinnedCount, sized],
  );

  const signature = pins ? columns.map((column) => column.id).join("\u0000") : "";
  const cells = lead + pinnedCount;
  useLayoutEffect(() => {
    const box = node.current;
    const heads = box?.querySelector("thead tr")?.children;
    if (!pins || box === null || heads === undefined) return;
    const fixed = Array.from(heads).slice(0, cells);
    const measure = () => {
      let left = 0;
      fixed.forEach((head, at) => {
        box.style.setProperty(leftOf(at), `${left}px`);
        left += head.getBoundingClientRect().width;
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const head of fixed) observer.observe(head);
    return () => observer.disconnect();
  }, [pins, cells, signature]);

  const style: Record<string, string> = {};
  widths.forEach((width, at) => {
    if (width !== undefined) style[widthOf(at)] = `${width}px`;
  });

  const start = (index: number) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const head = event.currentTarget.closest("th");
    const column = columns[index];
    if (head === null || column === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const width = clampColumnWidth(head.getBoundingClientRect().width);
    drag.current = { from: event.clientX, width, now: width };
    setHolding({ id: column.id, width });
  };
  const follow = (index: number) => (event: ReactPointerEvent<HTMLElement>) => {
    if (drag.current === null) return;
    drag.current.now = clampColumnWidth(
      drag.current.width + event.clientX - drag.current.from,
    );
    node.current?.style.setProperty(widthOf(index), `${drag.current.now}px`);
  };
  const letGo = (index: number, keep: boolean) => () => {
    const held = drag.current;
    const column = columns[index];
    drag.current = null;
    setHolding(null);
    if (held === null || column === undefined) return;
    if (keep && held.now !== held.width) {
      onLayoutChange?.(resizeColumn(layout, column.id, held.now));
      return;
    }
    /* Pressed and not moved, or the gesture taken away: as it was. */
    const was = layout?.widths?.[column.id];
    if (was === undefined) node.current?.style.removeProperty(widthOf(index));
    else node.current?.style.setProperty(widthOf(index), `${was}px`);
  };

  return {
    box: {
      ref: (element) => {
        node.current = element;
      },
      style,
    },
    pins,
    places,
    handle: (index) => {
      const column = columns[index];
      if (onLayoutChange === undefined || column === undefined) return null;
      return (
        /* For the pointer only: from the keyboard a column is widened in the columns panel,
           where it is also moved and pinned. A second stop in every header would be ten more
           presses of Tab between the search and the first row. */
        <span
          aria-hidden
          data-ui="table.column-edge"
          data-column={column.id}
          title={fillCopy(copy.table.widen, { column: column.header })}
          onPointerDown={start(index)}
          onPointerMove={follow(index)}
          onPointerUp={letGo(index, true)}
          onPointerCancel={letGo(index, false)}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => {
            event.stopPropagation();
            onLayoutChange(resizeColumn(layout, column.id, null));
          }}
          className="absolute inset-y-0 right-0 z-1 flex w-2 cursor-col-resize touch-none justify-end select-none after:my-1.5 after:w-px after:bg-line-strong after:transition-colors after:duration-(--duration-instant) hover:after:w-0.5 hover:after:bg-primary active:after:w-0.5 active:after:bg-primary"
        />
      );
    },
  };
}
