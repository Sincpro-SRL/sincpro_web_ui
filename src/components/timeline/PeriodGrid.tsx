"use client";

import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Preview } from "@sincpro/web-ui/primitives/overlay/Preview";
import { ChevronDown } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useState } from "react";

/** Period IDs are stable across locales. A label can repeat in another year. */
export type GridPeriod = { id: string; label: string };
export type PeriodValue = {
  value: ReactNode;
  detail?: ReactNode;
  /** Required for non-textual figures. */ label?: string;
};
export type PeriodTotals = {
  label: string;
  valueOf: (period: GridPeriod) => PeriodValue | null;
  total?: PeriodValue | null;
};
export type PeriodGroup<T> = {
  id: string;
  label?: string;
  tone?: Tone;
  items: readonly T[];
  subtotal?: PeriodTotals;
};
export type PeriodCell<T> = { item: T; period: GridPeriod; figure: PeriodValue };
export type PeriodGridProps<T> = {
  label: string;
  periods: readonly GridPeriod[];
  groups: readonly PeriodGroup<T>[];
  rowHeader: string;
  /** Let readers fold labelled groups while keeping their subtotals. */
  collapsible?: boolean;
  totalHeader?: string;
  keyOf: (item: T) => string;
  titleOf: (item: T) => string;
  detailOf?: (item: T) => ReactNode;
  valueOf: (item: T, period: GridPeriod) => PeriodValue | null;
  totalOf?: (item: T) => PeriodValue | null;
  footer?: PeriodTotals;
  /** Inline content. Put interactive controls in the preview. */
  renderCell?: (cell: PeriodCell<T>) => ReactNode;
  preview?: (cell: PeriodCell<T>) => ReactNode;
  onPress?: (cell: PeriodCell<T>) => void;
  onOpen?: (item: T) => void;
};

const palette: Record<Tone, { title: string; tile: string; line: string }> = {
  info: { title: "text-info", tile: "bg-info/8 border-info", line: "border-info" },
  good: { title: "text-good", tile: "bg-good/8 border-good", line: "border-good" },
  warn: { title: "text-warn", tile: "bg-warn/8 border-warn", line: "border-warn" },
  bad: { title: "text-bad", tile: "bg-bad/8 border-bad", line: "border-bad" },
  neutral: { title: "text-ink", tile: "bg-ground border-muted", line: "border-line-strong" },
  accent: {
    title: "text-ink",
    tile: "bg-accent/10 border-line-strong",
    line: "border-line-strong",
  },
};
const ROW =
  "sticky left-0 z-10 min-w-36 max-w-56 bg-surface px-2 py-2 text-left text-meta font-medium text-ink";
const CELL = "min-w-20 border-l border-line/60 p-1 text-center align-middle";
const TILE =
  "flex w-full flex-col items-center justify-center gap-0.5 rounded-control border-l-2 px-2 py-1.5 text-ink";
const TOTAL = CELL + " bg-ground";
function Figure({ figure }: { figure: PeriodValue | null | undefined }) {
  if (figure == null) return null;
  return (
    <>
      <span className="block font-semibold">{figure.value}</span>
      {figure.detail != null && (
        <span className="block text-micro font-normal text-muted">{figure.detail}</span>
      )}
    </>
  );
}

/** Skip sparse periods and subtotal rows without taking keys from a preview
 * (React events from a portalled dialog also reach the table). */
function navigate(event: KeyboardEvent<HTMLElement>) {
  if (
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.target !== event.currentTarget
  )
    return;
  const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
  if (!horizontal && event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const cell = event.currentTarget.closest("td");
  const table = cell?.closest("table");
  const row = cell?.closest("tr");
  if (!cell || !table || !row) return;
  event.preventDefault();
  event.stopPropagation();
  const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  let rowIndex = row.rowIndex,
    columnIndex = cell.cellIndex;
  while (true) {
    if (horizontal) columnIndex += step;
    else rowIndex += step;
    const nextRow = table.rows[rowIndex];
    if (!nextRow || (horizontal && !nextRow.cells[columnIndex])) return;
    const trigger =
      nextRow.cells[columnIndex]?.querySelector<HTMLElement>("[data-period-trigger]");
    if (trigger) {
      trigger.focus();
      return;
    }
  }
}

/** A time axis with discrete values. Context: each total is an independent
 * answer. A year can include rows on other pages or use a non-additive measure.
 * The caller supplies a bounded window of rows and periods in display order. */
export function PeriodGrid<T>({
  label,
  rowHeader,
  collapsible = true,
  periods,
  groups,
  keyOf,
  titleOf,
  detailOf,
  valueOf,
  totalHeader,
  totalOf,
  footer,
  renderCell,
  preview,
  onPress,
  onOpen,
}: PeriodGridProps<T>) {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  function toggle(id: string) {
    setFolded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const hasTotal = totalHeader !== undefined;
  const columns = 1 + periods.length + Number(hasTotal);
  const totals = (line: PeriodTotals, edge: string) => (
    <tr className={edge}>
      <th scope="row" className={ROW}>
        <strong>{line.label}</strong>
      </th>
      {periods.map((period) => (
        <td key={period.id} className={CELL}>
          <Figure figure={line.valueOf(period)} />
        </td>
      ))}
      {hasTotal && (
        <td className={TOTAL}>
          <Figure figure={line.total} />
        </td>
      )}
    </tr>
  );
  function cellOf(item: T, period: GridPeriod, tile: string) {
    const figure = valueOf(item, period);
    if (figure === null) return null;
    const cell = { item, period, figure };
    const name = [titleOf(item), period.label, figure.label].filter(Boolean).join(" · ");
    const content = renderCell ? renderCell(cell) : <Figure figure={figure} />;
    const look = TILE + " " + tile;
    if (!onPress && !preview) return <div className={look}>{content}</div>;
    const trigger = onPress ? (
      <button
        type="button"
        className={
          look +
          " hover:ring-1 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary"
        }
        data-period-trigger=""
        onKeyDown={navigate}
        onClick={() => onPress(cell)}
      >
        <span className="sr-only">{name}</span>
        {content}
      </button>
    ) : (
      <span className={look} tabIndex={0} data-period-trigger="" onKeyDown={navigate}>
        <span className="sr-only">{name}</span>
        {content}
      </span>
    );
    return preview ? (
      <Preview label={name} trigger={trigger}>
        <CellPreview cell={cell} render={preview} />
      </Preview>
    ) : (
      trigger
    );
  }
  return (
    <div
      data-ui="period-grid"
      className="max-h-screen min-w-0 overflow-auto rounded-ui-card border border-line bg-surface"
    >
      <table
        aria-label={label}
        className="w-full border-collapse text-meta tabular-nums text-ink"
      >
        <thead className="sticky top-0 z-20 bg-surface">
          <tr>
            <th scope="col" className={ROW}>
              {rowHeader}
            </th>
            {periods.map((period) => (
              <th key={period.id} scope="col" className={CELL + " font-medium text-muted"}>
                {period.label}
              </th>
            ))}
            {hasTotal && (
              <th scope="col" className={TOTAL}>
                {totalHeader}
              </th>
            )}
          </tr>
        </thead>
        {groups.map((group) => {
          const closed = collapsible && group.label !== undefined && folded.has(group.id);
          const paint = palette[group.tone ?? "info"];
          return (
            <tbody key={group.id}>
              {group.label !== undefined && (
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={columns}
                    className={`border-y border-line py-2 text-left font-semibold ${paint.title}`}
                  >
                    {collapsible ? (
                      <button
                        type="button"
                        aria-expanded={!closed}
                        onClick={() => toggle(group.id)}
                        className="hit-target sticky left-0 inline-flex items-center gap-1 px-2 hover:underline"
                      >
                        <ChevronDown
                          aria-hidden
                          className={closed ? "size-4 -rotate-90" : "size-4"}
                        />
                        {group.label}
                      </button>
                    ) : (
                      <span className="sticky left-0 px-2">{group.label}</span>
                    )}
                  </th>
                </tr>
              )}
              {!closed &&
                group.items.map((item) => (
                  <tr key={keyOf(item)} className="group">
                    <th
                      scope="row"
                      className={
                        ROW +
                        " border-t border-line group-hover:bg-ground group-focus-within:bg-ground"
                      }
                    >
                      {onOpen ? (
                        <button
                          type="button"
                          className="hit-target text-left hover:underline"
                          onClick={() => onOpen(item)}
                        >
                          {titleOf(item)}
                        </button>
                      ) : (
                        titleOf(item)
                      )}
                      {detailOf && (
                        <span className="block text-micro font-normal text-muted">
                          {detailOf(item)}
                        </span>
                      )}
                    </th>
                    {periods.map((period) => (
                      <td
                        key={period.id}
                        className={
                          CELL +
                          " border-t group-hover:bg-ground group-focus-within:bg-ground"
                        }
                      >
                        {cellOf(item, period, paint.tile)}
                      </td>
                    ))}
                    {hasTotal && (
                      <td className={TOTAL + " border-t"}>
                        <Figure figure={totalOf?.(item)} />
                      </td>
                    )}
                  </tr>
                ))}
              {group.subtotal && totals(group.subtotal, "border-t " + paint.line)}
            </tbody>
          );
        })}
        {footer && (
          <tfoot className="bg-ground text-body">
            {totals(footer, "border-ink border-t-2")}
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** Mount expensive previews only while open. */
function CellPreview<T>({
  cell,
  render,
}: {
  cell: PeriodCell<T>;
  render: (cell: PeriodCell<T>) => ReactNode;
}) {
  return render(cell);
}
