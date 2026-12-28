"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { PileFoot } from "@sincpro/web-ui/foundations/grouping";
import { useScrollBox } from "@sincpro/web-ui/foundations/sticky";
import { stickyTop } from "@sincpro/web-ui/foundations/stickyStyle";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { Cell } from "@sincpro/web-ui/primitives/value/Value";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ChevronRight, Plus } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";

/* ==================================================================== *
 *  SHEET TABLE — the glance at the raw data. The spreadsheet.
 *
 *  It is the third table in the system and it does not look like the other two:
 *
 *      DataTable    N records of the same kind. The columns are declared by the
 *                   code, because the code knows what an invoice is.
 *      ReportTable  a hierarchy that ends in totals.
 *      SheetTable   a MATRIX. The columns come out of the file and the code does
 *                   not know which ones they are nor how many; there may be
 *                   forty and the rows may be a million.
 *
 *  That changes three things, and all three are structural:
 *
 *  ── 1. It is virtualized ────────────────────────────────────────────
 *
 *  Drawing 100,000 `<tr>` hangs the tab. `@tanstack/react-virtual` draws the
 *  ~30 that are visible. It is from the same family as the table we already
 *  use, so a second way of thinking about the problem never enters the project.
 *
 *  ── 2. The first column stays pinned ────────────────────────────────
 *
 *  With forty columns, scrolling to the right loses track of which row each
 *  number belongs to. The pinned row number is what lets you find your way back.
 *
 *  ── 3. The cell has SEMANTICS, not just a value ─────────────────────
 *
 *  `null` is a missing value and `""` is an empty cell: they are different
 *  things and the engine tells them apart, so the interface does too. And `tone`
 *  paints the cell —an imputed value, one out of range, one that changed with
 *  respect to the real one—, which is what looking at raw data exists for.
 *
 *  ── 4. It can be fixed in place ─────────────────────────────────────
 *
 *  With `onCommit` the spreadsheet is edited like a spreadsheet and not like a
 *  form: the arrows move the active cell, `Enter` opens and commits moving down,
 *  `Tab` commits moving right, `Escape` cancels. Typing straight away with the
 *  cell active starts editing, which is what anyone coming from a spreadsheet
 *  does.
 *
 *  It is the «I saw the missing value, I fix it here» case — which until now
 *  forced you to download the CSV, edit it outside and upload it again.
 *
 *  ── 5. And it can grow ──────────────────────────────────────────────
 *
 *  With `onAddRow` a row is added the spreadsheet's way: `Enter` on the last
 *  row commits and lands on a new one below, in the same column, and «add a
 *  row» under the grid does the same from the mouse. The new row is the
 *  consumer's — it passes `rows` back one higher — and the active cell waits
 *  for it, so a backend that takes a moment does not lose the place.
 * ==================================================================== */

export type SheetCell = {
  row: number;
  column: SheetColumn;
  columnIndex: number;
  value: string | number | null;
  /** The default formatted value or tag. Editing always starts with the raw value. */
  content: ReactNode;
};

export interface SheetColumn {
  id: string;
  /** The name of the column, just as it came from the file. */
  header: string;
  /** The detected type, underneath the name. It is half the value of a glance:
   *  seeing that `importe` was read as text explains the rest of the screen. */
  type?: string;
  numeric?: boolean;
  /** How many decimals every number of the column is written with — cells and the totals of
   *  its bands: `2` lines «6.057,10» up over «8.370,57». Absent, up to two, as each value has. */
  decimals?: number;
  width?: number;
  /**
   * How a toned cell carries its tone. `fill` (the default) paints the cell — an imputed or
   * out-of-range value, which is what raw data is looked at for. `tag` writes the value as
   * the table's `Tag`: a column that holds a STATE («Observado», «Habilitado») reads in the
   * sheet as it reads in the table, and not as a stain behind a word.
   */
  look?: "fill" | "tag";
}

/** A row of the sheet that is the «show more» of the pile above it, or of a level of piles.
 *  Like a band, it is one more row of another kind: the sheet stays virtualized. */
export type SheetFoot = {
  foot: PileFoot;
  of: "rows" | "piles";
  depth: number;
  onMore: () => void;
};

const TONE: Record<Tone, string> = {
  neutral: "bg-ink/6",
  info: "bg-info/12",
  good: "bg-good/12",
  warn: "bg-warn/15",
  bad: "bg-bad/12",
  accent: "bg-accent/20",
};

const WIDTH = 168;
const HEIGHT = 28;

// Inline controls own their clicks. The editor itself must also survive a
// click to place the caret instead of resetting the active cell.
function ownsPress(target: EventTarget) {
  return (
    target instanceof Element &&
    target.closest(
      'button, a[href], input, textarea, select, [role="button"], [contenteditable="true"]',
    ) !== null
  );
}

/** The raw data as a spreadsheet: many columns, walked cell by cell with the arrows, and nothing to
 *  do to a row. */
export function SheetTable({
  columns,
  rows,
  /** The value of a cell, by index. It is a function and not a prebuilt matrix
   *  so that the consumer can read from wherever they want without copying a
   *  million rows into another structure. */
  value,
  renderCell,
  /** Which cells are painted and with what. `undefined` is unpainted, which is
   *  the normal case — a spreadsheet with everything colored highlights
   *  nothing. */
  tone,
  /** What the cell says on hover: «imputado por la mediana». */
  note,
  height = 420,
  rowLabel,
  band,
  onBandToggle,
  foot,
  caption,
  onCommit,
  editable,
  onAddRow,
}: {
  columns: readonly SheetColumn[];
  rows: number;
  renderCell?: (cell: SheetCell) => ReactNode;
  value: (row: number, column: SheetColumn, columnIndex: number) => string | number | null;
  tone?: (row: number, column: SheetColumn, columnIndex: number) => Tone | undefined;
  note?: (row: number, column: SheetColumn, columnIndex: number) => string | undefined;
  /** Pixel height of the scroll box. `"auto"` grows with the rows so a
   *  twenty-row glance is not a window with its own scrollbar. */
  height?: number | "auto";
  rowLabel?: (row: number) => string;
  /**
   * This row is not a row: it is the header of the pile that begins here.
   *
   * Grouping without losing virtualisation is this — **a band is one more
   * row, of another kind**. The alternative was one sheet per pile, and that is
   * N grids with N headers and N scrolls for a single set.
   *
   * `depth` is how deep the pile is. The sheet cannot take a
   * tree —it is virtualised by index, and an index is a position in a
   * sequence—, so the hierarchy is told by each band's indentation and not by the
   * nesting of the markup.
   */
  band?: (row: number) =>
    | {
        field?: string;
        label: string;
        count: number;
        open: boolean;
        depth?: number;
        /**
         * What the pile adds up IN EACH COLUMN, at that column's position.
         *
         * A band that puts its total in a corner forces you to look for which column
         * the number belongs to. Aligned under its column there is nothing to look for:
         * the grid already says what it means, which is what a
         * grid is for. `null` in a column that does not add up — which is most of them.
         */
        total?: (column: SheetColumn, columnIndex: number) => string | number | null;
      }
    | undefined;
  onBandToggle?: (row: number) => void;
  /** This row is the foot of a pile or of a level: «Ver 50 más», «Ver 50 grupos más». */
  foot?: (row: number) => SheetFoot | undefined;
  caption?: ReactNode;
  /** Present = the spreadsheet is editable. It receives the raw text just as it
   *  was typed; converting it to the column's type belongs to the domain, not
   *  here. */
  onCommit?: (row: number, column: SheetColumn, columnIndex: number, next: string) => void;
  /** Which cells are editable. Without this, all of them — but a computed column
   *  or an identifier is not touched. */
  editable?: (row: number, column: SheetColumn, columnIndex: number) => boolean;
  /** Present = rows can be added (see the file's header). Only with `onCommit`: a row
   *  that cannot be written in is not worth adding. */
  onAddRow?: () => void;
}) {
  const copy = useUiCopy();
  const labelOf =
    rowLabel ?? ((index: number) => numberFormat(copy.locale).format(index + 1));

  /* `"auto"` is for a set that already came CUT —a page of eighty— and
     in effect stops virtualising: with no scroll of its own, the visible window is the
     whole box and every row is drawn. For raw data —where there are
     a million— a height must be declared, and then only the ~30 in
     view are drawn. When the box is a scroll container is decided by `useScrollBox`. */
  const scrollBox = useScrollBox<HTMLDivElement>(height === "auto" ? {} : { height });
  const virtualizer = useVirtualizer({
    count: rows,
    getScrollElement: () => scrollBox.ref.current,
    estimateSize: () => HEIGHT,
    overscan: 12,
  });

  const items = virtualizer.getVirtualItems();

  const [active, setActive] = useState<{ rowIndex: number; columnIndex: number } | null>(
    null,
  );
  const [draft, setDraft] = useState<string | null>(null);
  const editing = draft !== null;
  const isEditable = onCommit !== undefined;

  function canEdit(rowIndex: number, columnIndex: number): boolean {
    if (!isEditable) return false;
    const column = columns[columnIndex];
    if (column === undefined) return false;
    return editable === undefined || editable(rowIndex, column, columnIndex);
  }

  function goTo(rowIndex: number, columnIndex: number) {
    const rr = Math.max(0, Math.min(rows - 1, rowIndex));
    const cc = Math.max(0, Math.min(columns.length - 1, columnIndex));
    setActive({ rowIndex: rr, columnIndex: cc });
    setDraft(null);
    virtualizer.scrollToIndex(rr);
  }

  function openCell(rowIndex: number, columnIndex: number, initial?: string) {
    if (!canEdit(rowIndex, columnIndex)) return;
    const column = columns[columnIndex]!;
    setActive({ rowIndex, columnIndex });
    setDraft(initial ?? String(value(rowIndex, column, columnIndex) ?? ""));
  }

  function commit(dr: number, dc: number) {
    if (active === null || draft === null) return;
    const column = columns[active.columnIndex];
    if (column !== undefined) onCommit?.(active.rowIndex, column, active.columnIndex, draft);
    setDraft(null);
    if (dr !== 0 || dc !== 0) goTo(active.rowIndex + dr, active.columnIndex + dc);
  }

  /* The column the active cell waits in until the added row arrives, and how many rows
     there were when it was asked for. */
  const canAdd = isEditable && onAddRow !== undefined;
  const [arriving, setArriving] = useState<{ c: number; from: number } | null>(null);
  function addRow(columnIndex: number) {
    if (!canAdd) return;
    setArriving({ c: columnIndex, from: rows });
    onAddRow?.();
  }
  useEffect(() => {
    if (arriving === null || rows <= arriving.from) return;
    setArriving(null);
    setActive({ rowIndex: rows - 1, columnIndex: arriving.c });
    setDraft(null);
    virtualizer.scrollToIndex(rows - 1);
    scrollBox.ref.current?.focus();
    /* `v` and `scrollBox` are new objects every render; the row count is what decides. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, arriving]);

  /* All the keyboard handling in one place. Splitting it between the box and
     each cell is how you end up with spreadsheets whose arrows sometimes move
     and sometimes scroll. */
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    /* A key on a button inside the grid — a band's toggle, a «Ver más» — is that button's:
       Enter, Space and Tab belong to it, not to the active cell. */
    if (event.target instanceof Element && event.target.closest("[data-sheet-widget],button"))
      return;
    if (active === null) return;
    const { rowIndex, columnIndex } = active;

    if (editing) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDraft(null);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (!event.shiftKey && canAdd && rowIndex === rows - 1) {
          commit(0, 0);
          addRow(columnIndex);
        } else commit(event.shiftKey ? -1 : 1, 0);
      } else if (event.key === "Tab") {
        event.preventDefault();
        commit(0, event.shiftKey ? -1 : 1);
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        goTo(rowIndex + 1, columnIndex);
        return;
      case "ArrowUp":
        event.preventDefault();
        goTo(rowIndex - 1, columnIndex);
        return;
      case "ArrowRight":
      case "Tab":
        event.preventDefault();
        goTo(rowIndex, columnIndex + (event.shiftKey && event.key === "Tab" ? -1 : 1));
        return;
      case "ArrowLeft":
        event.preventDefault();
        goTo(rowIndex, columnIndex - 1);
        return;
      case "Enter":
      case "F2":
        event.preventDefault();
        openCell(rowIndex, columnIndex);
        return;
      case "Delete":
      case "Backspace":
        event.preventDefault();
        if (canEdit(rowIndex, columnIndex)) {
          const column = columns[columnIndex];
          if (column !== undefined) onCommit?.(rowIndex, column, columnIndex, "");
        }
        return;
      default:
        /* Typing with the cell active starts editing and keeps the keystroke:
           it is what anyone coming from a spreadsheet does, and losing the first
           character feels like the app is not responding. */
        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault();
          openCell(rowIndex, columnIndex, event.key);
        }
    }
  }

  return (
    <div className="flex min-w-0 flex-col">
      {caption === undefined ? null : (
        <div className="px-3 pb-2 text-meta text-muted">{caption}</div>
      )}

      {/* `grid` and not `table`: with `position: sticky` on two axes at once, a
          real table forces you to fight the stacking order of `thead` against
          the one of the first cell of each row. With a grid the header and the
          column are ordinary boxes and each one declares its own `z`. */}
      <div
        ref={scrollBox.ref}
        style={scrollBox.style}
        onKeyDown={isEditable ? onKey : undefined}
        tabIndex={isEditable ? 0 : scrollBox.tabIndex}
        className={`relative min-w-0 rounded-box border border-line bg-surface outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${scrollBox.className}`}
        role="grid"
        aria-rowcount={rows}
        aria-colcount={columns.length + 1}
      >
        {/* `minWidth` and not `width`: with few columns, a fixed width left half
            the box empty and without lines, as if the table had been cut off.
            With a minimum, the rows reach the edge and the filler at the end
            says there are no more columns, which is something else. */}
        <div
          style={{
            minWidth: `${ROW_LABEL_WIDTH + columns.reduce((total, column) => total + (column.width ?? WIDTH), 0)}px`,
          }}
        >
          {/* The header */}
          <div
            className="sticky z-20 flex border-b border-line-strong bg-ground"
            style={stickyTop}
            role="row"
          >
            <div
              className="sticky left-0 z-30 shrink-0 border-r border-line bg-ground"
              style={{ width: ROW_LABEL_WIDTH }}
            />
            {columns.map((column) => (
              <div
                key={column.id}
                role="columnheader"
                style={{ width: column.width ?? WIDTH }}
                className={`flex shrink-0 flex-col justify-center gap-0.5 border-r border-line px-2.5 py-1.5 ${
                  column.numeric === true ? "items-end" : "items-start"
                }`}
              >
                <span
                  className="max-w-full truncate text-meta font-medium text-ink"
                  title={column.header}
                >
                  {column.header}
                </span>
                {column.type === undefined ? null : (
                  <span className="max-w-full truncate font-mono text-micro text-muted">
                    {column.type}
                  </span>
                )}
              </div>
            ))}
            <div className="flex-1" />
          </div>

          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {items.map((item) => {
              const below = foot?.(item.index);
              if (below !== undefined) {
                /* Sticks to the left like the band's label: with forty columns the button
                   must not scroll away with the grid it pages. */
                return (
                  <div
                    key={item.key}
                    role="row"
                    aria-rowindex={item.index + 1}
                    className="absolute top-0 left-0 flex w-full border-b border-line bg-surface"
                    style={{ height: item.size, transform: `translateY(${item.start}px)` }}
                  >
                    <div
                      role="gridcell"
                      aria-colspan={columns.length + 1}
                      className="sticky left-0 flex items-center px-2.5"
                      style={{
                        paddingLeft: `calc(${ROW_LABEL_WIDTH}px + var(--spacing-indent) * ${below.depth} + 0.625rem)`,
                      }}
                    >
                      <PileFootLine foot={below.foot} onMore={below.onMore} of={below.of} />
                    </div>
                  </div>
                );
              }
              const heap = band?.(item.index);
              if (heap !== undefined) {
                /* The band sticks to the LEFT like the row number:
                   with forty columns, a label that goes away with the horizontal
                   scroll stops saying which pile you are in just when
                   you are furthest from it. */
                return (
                  /* The band RESPECTS the grid: label in the fixed column on
                     the left, and then one cell per column —empty, unless
                     that column adds something up—. It used to be a loose label that
                     ignored the columns, and then a total sat in a
                     corner without saying which column it was. */
                  <div
                    key={item.key}
                    role="row"
                    aria-rowindex={item.index + 1}
                    className="absolute top-0 left-0 flex w-full border-b border-line-strong bg-ground"
                    style={{ height: item.size, transform: `translateY(${item.start}px)` }}
                  >
                    {/* A row of a grid holds cells: the band's toggle sits in one, and it is
                        named by what it opens — the chevron alone said nothing. */}
                    <div
                      role="gridcell"
                      className="sticky left-0 z-10 shrink-0 border-r border-line bg-ground"
                      style={{ height: "100%", width: ROW_LABEL_WIDTH }}
                    >
                      {onBandToggle === undefined ? null : (
                        <button
                          type="button"
                          onClick={() => onBandToggle(item.index)}
                          aria-expanded={heap.open}
                          aria-label={fillCopy(
                            heap.open ? copy.report.close : copy.report.open,
                            {
                              name: heap.label,
                            },
                          )}
                          className="flex h-full w-full min-w-0 items-center gap-1.5 px-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                          style={
                            heap.depth === undefined || heap.depth === 0
                              ? undefined
                              : {
                                  paddingLeft: `calc(var(--spacing-indent) * ${heap.depth} + 0.625rem)`,
                                }
                          }
                        >
                          <ChevronRight
                            className={`size-(--size-icon-sm) shrink-0 text-muted transition-transform duration-(--duration-instant) ${
                              heap.open ? "rotate-90" : ""
                            }`}
                            strokeWidth={2}
                            aria-hidden
                          />
                        </button>
                      )}
                    </div>

                    {/* The pile's label takes the FIRST column, which is
                        where someone looks for it; from the second on go the
                        totals, each under its own. */}
                    {columns.map((column, ci) => {
                      const total = heap.total?.(column, ci) ?? null;
                      return (
                        <div
                          key={column.id}
                          role="gridcell"
                          style={{ width: column.width ?? WIDTH }}
                          className={`flex shrink-0 items-center overflow-hidden border-r border-line px-2.5 whitespace-nowrap ${
                            column.numeric === true ? "justify-end" : "justify-start"
                          }`}
                        >
                          {ci === 0 ? (
                            <span className="flex min-w-0 items-center gap-1.5">
                              {heap.field === undefined ? null : (
                                <span className="shrink-0 text-micro text-muted">
                                  {heap.field}
                                </span>
                              )}
                              <span className="truncate text-micro font-medium text-ink">
                                {heap.label}
                              </span>
                              <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro tabular-nums text-muted">
                                {numberFormat(copy.locale).format(heap.count)}
                              </span>
                            </span>
                          ) : total === null ? null : (
                            <span className="truncate text-meta font-medium tabular-nums text-ink">
                              {typeof total === "number"
                                ? numberFormat(
                                    copy.locale,
                                    column.decimals === undefined
                                      ? {}
                                      : {
                                          minimumFractionDigits: column.decimals,
                                          maximumFractionDigits: column.decimals,
                                        },
                                  ).format(total)
                                : total}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              }
              return (
                <div
                  key={item.key}
                  role="row"
                  aria-rowindex={item.index + 1}
                  className="absolute top-0 left-0 flex w-full border-b border-line"
                  style={{ height: item.size, transform: `translateY(${item.start}px)` }}
                >
                  <div
                    className="sticky left-0 z-10 flex shrink-0 items-center justify-end border-r border-line bg-surface px-2 text-micro tabular-nums text-muted"
                    style={{ width: ROW_LABEL_WIDTH }}
                  >
                    {labelOf(item.index)}
                  </div>

                  {columns.map((column, ci) => {
                    const cellTone = tone?.(item.index, column, ci);
                    const cellNote = note?.(item.index, column, ci);
                    const isActive =
                      active !== null &&
                      active.rowIndex === item.index &&
                      active.columnIndex === ci;
                    const isEditingHere = isActive && editing;
                    return (
                      <div
                        key={column.id}
                        role="gridcell"
                        title={cellNote}
                        aria-selected={isActive}
                        onClick={
                          isEditable && !isEditingHere
                            ? (event) => {
                                if (!ownsPress(event.target)) goTo(item.index, ci);
                              }
                            : undefined
                        }
                        onDoubleClick={
                          isEditable && !isEditingHere
                            ? (event) => {
                                if (!ownsPress(event.target)) openCell(item.index, ci);
                              }
                            : undefined
                        }
                        style={{ width: column.width ?? WIDTH }}
                        className={`relative flex shrink-0 items-center overflow-hidden border-r border-line px-2.5 text-meta tabular-nums whitespace-nowrap text-ink ${
                          column.numeric === true ? "justify-end" : "justify-start"
                        } ${cellTone === undefined || column.look === "tag" ? "" : TONE[cellTone]} ${
                          /* The outline of the active cell goes on the inside
                           (`inset-ring`) and not on the outside: a 2 px border
                           would push the content and the whole row would dance
                           as you move around with the arrows. */
                          isActive
                            ? "inset-ring-2 inset-ring-primary"
                            : isEditable
                              ? "cursor-cell"
                              : ""
                        }`}
                      >
                        {isEditingHere ? (
                          <input
                            aria-label={column.header}
                            autoFocus
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            onBlur={() => commit(0, 0)}
                            className={`absolute inset-0 w-full bg-surface px-2.5 text-meta tabular-nums text-ink outline-none ${
                              column.numeric === true ? "text-right" : "text-left"
                            }`}
                          />
                        ) : (
                          (() => {
                            const cellValue = value(item.index, column, ci);
                            const content =
                              column.look === "tag" &&
                              cellTone !== undefined &&
                              cellValue !== null &&
                              cellValue !== "" ? (
                                <Tag
                                  tone={cellTone}
                                  title={
                                    typeof cellValue === "string" ? cellValue : undefined
                                  }
                                >
                                  <span className="max-w-full truncate">
                                    {String(cellValue)}
                                  </span>
                                </Tag>
                              ) : (
                                /* Cut by the column's WIDTH, with «…» and the whole text a hover
                               away: «TRASPASO CTA PROPIA BN» fit the character limit and not
                               the column, and was clipped mid-letter. */
                                <span
                                  className="min-w-0 truncate"
                                  title={
                                    typeof cellValue === "string" && cellValue !== ""
                                      ? cellValue
                                      : undefined
                                  }
                                >
                                  <Cell
                                    value={cellValue}
                                    max={24}
                                    decimals={column.decimals}
                                  />
                                </span>
                              );
                            if (!renderCell) return content;
                            const custom = renderCell({
                              row: item.index,
                              column,
                              columnIndex: ci,
                              value: cellValue,
                              content,
                            });
                            return custom === undefined || custom === content ? (
                              content
                            ) : (
                              <span className="min-w-0 max-w-full" data-sheet-widget="">
                                {custom}
                              </span>
                            );
                          })()
                        )}
                      </div>
                    );
                  })}
                  <div className="flex-1" />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {canAdd ? (
        /* Under the grid and outside its scroll box, like the editable table's «add»: in
           view however far down a long sheet is scrolled. The new row's first cell that
           can be written takes the place. */
        <div className="px-1 py-0.5">
          <button
            type="button"
            onClick={() => {
              const first = columns.findIndex((_, ci) => canEdit(rows, ci));
              addRow(first === -1 ? 0 : first);
            }}
            className="flex w-full items-center gap-1.5 rounded-control px-2 py-0.5 text-left text-meta text-primary transition-colors duration-(--duration-instant) hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
          >
            <Plus className="size-(--size-icon-sm)" strokeWidth={2.5} aria-hidden />
            {copy.editable.addRow}
          </button>
        </div>
      ) : null}
    </div>
  );
}

const ROW_LABEL_WIDTH = 64;
