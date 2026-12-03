"use client";

import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { stickyTop, useScrollBox } from "@sincpro/web-ui/foundations/sticky";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { CELL_TONE } from "@sincpro/web-ui/primitives/table/cellTone";
import type { WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import {
  pressSort,
  sortPosition,
  type SortState,
} from "@sincpro/web-ui/primitives/table/sorting";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from "lucide-react";
import { createContext, type ReactNode, useContext, useId } from "react";

/* ==================================================================== *
 *  TABLE — the way this product shows N records.
 *
 *  Dense, but readable, and a single split is what makes that possible:
 *
 *      the header in PROPORTIONAL        is a word
 *      a number in TABULAR FIGURES       is a value that lines up with the one below
 *
 *  That is what makes a table readable at a glance: the eye tells the frame
 *  apart from the content without reading either of them. Everything in mono
 *  —which is where this product came from— turned the header into just another
 *  row of data, and the whole report into a terminal. Mono is now for codes
 *  only, and only when a cell asks for it.
 *
 *  ── Three sort states, not two ──────────────────────────────────────
 *
 *  Ascending, descending and **unsorted**. The third one is not a luxury: the
 *  natural order of a delivery queue is the order they arrived in, and a table that
 *  only toggles asc/desc has no way back to it. Losing the original order and
 *  not being able to get it back is the number one complaint about any
 *  sortable table.
 *
 *  ── And more than one column ────────────────────────────────────────
 *
 *  Shift+click adds the column as a TIE-BREAKER instead of replacing the order:
 *  «by date, then by customer». Each sorted header then carries its place (1,
 *  2, 3) next to the arrow, because two arrows alone do not say which one
 *  decides. The model is in `sorting.ts`.
 *
 *  ── The header stays pinned ─────────────────────────────────────────
 *
 *  It is the difference between a long table you can read and one where, by
 *  row forty, nobody knows which column they are looking at any more. It needs
 *  the box to have a height: without `height` there is no scroll of its own
 *  and nothing to stick to.
 * ==================================================================== */

export function Table({
  children,
  /** With a height, the table scrolls on its own and the header sticks.
   *  Without a height, the page scrolls and the header goes away. */
  height,
  rowCount,
}: {
  children: ReactNode;
  /** A number means pixels; a string goes through as is, so `26rem` follows the
   *  system scale instead of pinning a size in pixels. */
  height?: number | string;
  /** How many rows the table REALLY has, header and footer included, when it draws only
   *  some of them (`useRowWindow`): a screen reader says «row 412 of 3 000» and not
   *  «row 12 of 40». Leave it out when every row is drawn. */
  rowCount?: number;
}) {
  const caja = useScrollBox<HTMLDivElement>(height === undefined ? {} : { height });

  return (
    /* When this box is a scroll container and when it is not is decided by
       `useScrollBox`: the whole dilemma lives there, and so does its explanation. The
       three tables of the system solved it with three copies of the same
       measurement. */
    <div
      ref={caja.ref}
      tabIndex={caja.tabIndex}
      className={`min-w-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${caja.className}`}
      style={caja.style}
    >
      <table
        data-ui="table"
        aria-rowcount={rowCount}
        className="w-full border-separate border-spacing-0 text-left"
      >
        {children}
      </table>
    </div>
  );
}

/** The text of a column header, shared by every table of the family. Ink and semibold, not
 *  muted: in grey at the cells' weight the names of the columns read as one more row. */
export const HEADER_TEXT = "text-meta font-semibold whitespace-nowrap text-ink";

export function THead({
  children,
  rowIndex,
}: {
  children: ReactNode;
  /** Its `aria-rowindex`, set only when the table says its `rowCount`. */
  rowIndex?: number;
}) {
  return (
    /* It sticks BELOW whatever is already stuck —the application bar and the
       list's— and not at `top: 0`, which tucked it behind both. Without a height on
       `Table` the page is what scrolls, and there the difference is exactly
       what made the column names disappear. See `system/sticky.tsx`. */
    <thead className="sticky z-10 bg-ui-table-head" style={stickyTop} data-ui="table.head">
      <tr aria-rowindex={rowIndex}>{children}</tr>
    </thead>
  );
}

/** A column. If it gets a `sortKey`, it can be sorted.
 *
 *  The icon is ALWAYS there, dimmed when the column is not sorted: an
 *  indicator that only shows up once you sort does not say which columns are
 *  sortable, and then you have to try them one by one. */
export function Th({
  children,
  sortKey,
  sort,
  onSort,
  numeric = false,
  align,
  width,
}: {
  children: ReactNode;
  sortKey?: string;
  /** The order of the set, outermost first. Empty is «as they came». */
  sort?: readonly SortState[];
  onSort?: (next: SortState[]) => void;
  /** Numbers align to the right: that is what lets you compare orders of
   *  magnitude without reading the figures. */
  numeric?: boolean;
  /** The alignment, when it is NOT because it is a number. They are two
   *  different things: `numeric` says «this is a figure» and drags along the
   *  right alignment and the tabular figures; `align` only pushes. A status
   *  label on the right is not a number. */
  align?: "left" | "right";
  /** A number means pixels; a string goes through as is, so `6rem` follows the
   *  system scale instead of pinning a size in pixels. */
  width?: number | string;
}) {
  const copy = useUiCopy();
  const at = sortKey === undefined ? null : sortPosition(sort, sortKey);
  const dir = at?.direction;
  /* The place is drawn only when there is more than one criterion: «1» alone says nothing
     the arrow did not. */
  const ranked = at !== null && (sort?.length ?? 0) > 1;
  const right = (align ?? (numeric ? "right" : "left")) === "right";

  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <th
      scope="col"
      style={width === undefined ? undefined : { width }}
      /* ARIA asks for `aria-sort` on ONE header at a time: the primary. A tie-breaker says
         its place in its own name instead (below), and an unsorted sortable column says
         `none`. */
      aria-sort={
        sortKey === undefined
          ? undefined
          : at === null
            ? "none"
            : at.index > 0
              ? undefined
              : dir === "asc"
                ? "ascending"
                : "descending"
      }
      className={`border-b border-line-strong px-3 py-2 ${HEADER_TEXT} ${
        right ? "text-right" : "text-left"
      }`}
    >
      {sortKey === undefined ? (
        children
      ) : (
        <button
          type="button"
          title={copy.sorting.addHint}
          /* Shift+click selects the header's text in some browsers before the click lands. */
          onMouseDown={(event) => {
            if (event.shiftKey) event.preventDefault();
          }}
          onClick={(event) => onSort?.(pressSort(sort ?? [], sortKey, event.shiftKey))}
          className={`inline-flex items-center gap-1 rounded-control transition-colors duration-(--duration-instant) select-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
            right ? "flex-row-reverse" : ""
          } ${at === null ? "" : "text-ink"}`}
        >
          {children}
          <span className="inline-flex shrink-0 items-center gap-px">
            <Icon
              className={`size-(--size-icon-sm) shrink-0 ${at === null ? "text-line-strong" : "text-primary"}`}
              strokeWidth={2}
              aria-hidden
            />
            {ranked ? (
              <span aria-hidden className="text-micro text-primary tabular-nums">
                {at.index + 1}
              </span>
            ) : null}
          </span>
          {ranked ? (
            <span className="sr-only">
              {fillCopy(copy.sorting.place, {
                place: String(at.index + 1),
                direction: dir === "asc" ? copy.sorting.asc : copy.sorting.desc,
              })}
            </span>
          ) : null}
        </button>
      )}
    </th>
  );
}

/** The wash of a row lives on the cells, not on the `<tr>`: the table is `border-separate`.
 *  Edge to edge, like the head and the hairlines — the table had a 4 px side padding to keep a
 *  rounded wash off the card, and with square stripes it only cut every line short of it. */
const RowMark = createContext<{ selected: boolean; interactive: boolean; line?: string }>({
  selected: false,
  interactive: false,
});

/* Square, edge to edge: a table row is a stripe. Its cells used to round their outer corners
   so the wash read as a pill, and the hairline under a rounded corner follows the curve — every
   separator of every table hooked up at both ends, read-only rows included. */
const ROW_WASH = "group-hover/row:bg-ink/4";
const ROW_ON = "bg-primary/8";

/* The hover wash only where a click does something: on a read-only row it promised a click
   that did nothing. */
function rowWash({ selected, interactive }: { selected: boolean; interactive: boolean }) {
  return selected ? ROW_ON : interactive ? ROW_WASH : "";
}

export function Tr({
  children,
  onClick,
  selected = false,
  windowed,
  rowId,
  line,
}: {
  children: ReactNode;
  onClick?: () => void;
  selected?: boolean;
  /** Set by a table that draws only the rows in view (`useRowWindow`). */
  windowed?: WindowedRow;
  /** The row's id as `data-row-id`: what a drag reads to know which row it is over
   *  (`useRowReorder`). */
  rowId?: string;
  /** A class every cell of the row carries — the line where a dragged row would land
   *  (`useRowReorder`'s `line`). On the cells: a separated table draws no border on a row. */
  line?: string;
}) {
  return (
    <RowMark.Provider
      value={{
        selected,
        interactive: onClick !== undefined,
        ...(line === undefined ? {} : { line }),
      }}
    >
      <tr
        {...windowed}
        {...(rowId === undefined ? {} : { "data-row-id": rowId })}
        onClick={onClick}
        className={`group/row ${onClick === undefined ? "" : "cursor-pointer"}`}
      >
        {children}
      </tr>
    </RowMark.Provider>
  );
}

/**
 * A row that opens its own detail underneath.
 *
 * Context: `DataTable` expands GROUPS —TanStack takes care of that— and that is
 * not enough for the most common case in this product: a column that opens up
 * to show its distribution. That is not a group, it is the detail of ONE row,
 * and every view was writing it by hand with its own `colSpan` and its own
 * chevron.
 *
 * The trigger is the first cell and not a column of chevrons: a whole column
 * for a 12 px control is width that a twelve-column table needs.
 */
export function TrDetail({
  children,
  detail,
  open,
  onToggle,
  columns,
  label,
  selected = false,
}: {
  children: ReactNode;
  detail: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** How many columns the table has, so the detail spans all of them. */
  columns: number;
  /** What is being opened, for the screen reader: «distribución de importe». */
  label: string;
  selected?: boolean;
}) {
  const id = useId();
  return (
    <RowMark.Provider value={{ selected, interactive: true }}>
      <>
        <tr onClick={onToggle} className="group/row cursor-pointer">
          <td
            className={`border-b border-line py-1.5 pr-0 pl-2.5 align-middle ${rowWash({ selected, interactive: true })}`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              aria-expanded={open}
              aria-controls={id}
              aria-label={label}
              className="hit-target inline-flex size-5 items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ChevronRight
                className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
                  open ? "rotate-90" : ""
                }`}
                strokeWidth={2}
              />
            </button>
          </td>
          {children}
        </tr>

        {/* The detail row stays in the DOM ALWAYS and just hides: if it went away,
          React would unmount what is inside and reopening it would lose its
          state —a recomputed chart, a scroll position—. It is the same rule as
          the composer's maximized panel. */}
        <tr id={id} hidden={!open}>
          <td colSpan={columns + 1} className="border-b border-line bg-ground px-3 py-3">
            {detail}
          </td>
        </tr>
      </>
    </RowMark.Provider>
  );
}
/* `CELL_TONE` is a plain table (`cellTone.ts`), without the directive, so a server component
   reads it; re-exported so every path that read it here keeps reading it. */
export { CELL_TONE };

/** The wash of the row a cell sits in: for cells drawn outside `Td`, like the row's actions. */
export function useRowWash(): string {
  return rowWash(useContext(RowMark));
}

export function Td({
  children,
  numeric = false,
  align,
  /** A CODE — an id, a hash, a key — set in the monospaced face. Off by default: a
   *  number does not need it (a numeric cell gets tabular figures on its own), and a
   *  name in mono reads like a log, not like a report. */
  mono = false,
  /** Paints the whole cell. For what the eye has to find without reading: an
   *  imputed value, one out of range, a row that changed.
   *
   *  Context: it is the CELL and not the text. Tinting the text says «this
   *  number is of another kind»; tinting the cell says «look here», which is
   *  something else — and in a table of forty rows by six columns, colored text
   *  gets lost. */
  tone,
  title,
  fit = false,
}: {
  children: ReactNode;
  /** As narrow as what it holds, without the side padding: a cell for a control — the grip
   *  that moves the row — and not for a value. */
  fit?: boolean;
  numeric?: boolean;
  /** Pushes without saying it is a number. See the note on `Th`. */
  align?: "left" | "right";
  mono?: boolean;
  tone?: Tone;
  /** Why it is painted. A colored cell with no explanation is a question. */
  title?: string;
}) {
  const mark = useContext(RowMark);
  return (
    <td
      title={title}
      className={`border-b border-line py-1.5 text-meta text-ink ${
        fit ? "w-0 pr-0 pl-1 align-middle" : "px-3"
      } ${
        (align ?? (numeric ? "right" : "left")) === "right" ? "text-right" : "text-left"
      } ${mono ? "font-mono tabular-nums" : numeric ? "tabular-nums whitespace-nowrap" : ""} ${
        tone === undefined ? rowWash(mark) : CELL_TONE[tone]
      } ${mark.line ?? ""}`}
    >
      {children}
    </td>
  );
}

/** The selection checkbox, with its third state.
 *
 *  «some» is not an ornament: without it, the header checkbox of a table with
 *  three of forty rows selected lies in both directions — empty says «none»
 *  and filled says «all». */
export function SelectBox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange?: (next: boolean) => void;
  label: string;
}) {
  return (
    /* The box is drawn small so a list keeps its density, and it answers to `--size-target`
       around it (44px under a finger): the label is the target. A tap on it never reaches the
       row, which would open the record instead of choosing it. */
    <label
      className="hit-target inline-flex shrink-0 cursor-pointer"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={checked}
        aria-label={label}
        ref={(el) => {
          if (el !== null) el.indeterminate = indeterminate && !checked;
        }}
        onChange={(e) => onChange?.(e.target.checked)}
        onClick={(e) => e.stopPropagation()}
        className="size-3.5 shrink-0 cursor-pointer accent-primary touch:size-5"
      />
    </label>
  );
}

/* `BulkBar` used to live here and was deleted: selection now transforms the
   `ListingBar` in its place, which is better for one concrete reason — a bar
   that APPEARS pushes the list down right when somebody is ticking checkboxes,
   and the row they were about to tick is no longer where it was.

   It gets deleted instead of kept «just in case»: a piece with no consumers is
   one that somebody will use tomorrow without knowing it was replaced. */
