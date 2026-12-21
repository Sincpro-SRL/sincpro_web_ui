"use client";

import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Preview } from "@sincpro/web-ui/primitives/overlay/Preview";
import type { ReactNode } from "react";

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
  info: { title: "text-info", tile: "bg-info/12 border-info", line: "border-info" },
  good: { title: "text-good", tile: "bg-good/12 border-good", line: "border-good" },
  warn: { title: "text-warn", tile: "bg-warn/12 border-warn", line: "border-warn" },
  bad: { title: "text-bad", tile: "bg-bad/12 border-bad", line: "border-bad" },
  neutral: { title: "text-ink", tile: "bg-ground border-muted", line: "border-line-strong" },
  accent: { title: "text-ink", tile: "bg-accent/15 border-accent", line: "border-accent" },
};
const ROW =
  "sticky left-0 z-10 min-w-36 max-w-56 bg-surface px-2 py-2 text-left text-meta font-medium text-ink";
const CELL = "min-w-20 border-l border-line p-1 text-center align-middle";
const TILE =
  "flex w-full flex-col items-center justify-center gap-0.5 rounded-control border-l-4 px-2 py-2 text-ink";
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

/** A time axis with discrete values. Context: each total is an independent
 * answer. A year can include rows on other pages or use a non-additive measure.
 * The caller supplies a bounded window of rows and periods in display order. */
export function PeriodGrid<T>({
  label,
  rowHeader,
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
  const hasTotal = totalHeader !== undefined;
  const columns = 1 + periods.length + Number(hasTotal);
  const totals = (line: PeriodTotals, edge: string) => (
    <tr className={`border-t ${edge}`}>
      <th scope="row" className={ROW}>
        <strong>{line.label}</strong>
      </th>
      {periods.map((period) => (
        <td key={period.id} className={CELL}>
          <Figure figure={line.valueOf(period)} />
        </td>
      ))}
      {hasTotal && (
        <td className={CELL}>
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
        onClick={() => onPress(cell)}
      >
        <span className="sr-only">{name}</span>
        {content}
      </button>
    ) : (
      <span className={look} tabIndex={0}>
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
      className="min-w-0 overflow-auto rounded-ui-card border border-line bg-surface"
    >
      <table
        aria-label={label}
        className="w-full border-collapse text-meta tabular-nums text-ink"
      >
        <thead>
          <tr>
            <th scope="col" className={ROW}>
              {rowHeader}
            </th>
            {periods.map((p) => (
              <th key={p.id} scope="col" className={CELL + " font-medium text-muted"}>
                {p.label}
              </th>
            ))}
            {hasTotal && (
              <th scope="col" className={CELL}>
                {totalHeader}
              </th>
            )}
          </tr>
        </thead>
        {groups.map((group) => {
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
                    <span className="sticky left-0 px-2">{group.label}</span>
                  </th>
                </tr>
              )}
              {group.items.map((item) => (
                <tr key={keyOf(item)} className="group">
                  <th
                    scope="row"
                    className={ROW + " border-t border-line group-hover:bg-ground"}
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
                    <td key={period.id} className={CELL + " border-t group-hover:bg-ground"}>
                      {cellOf(item, period, paint.tile)}
                    </td>
                  ))}
                  {hasTotal && (
                    <td className={CELL + " border-t"}>
                      <Figure figure={totalOf?.(item)} />
                    </td>
                  )}
                </tr>
              ))}
              {group.subtotal && totals(group.subtotal, paint.line)}
            </tbody>
          );
        })}
        {footer && <tfoot>{totals(footer, "border-ink")}</tfoot>}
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
