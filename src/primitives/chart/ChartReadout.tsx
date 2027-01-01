"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { seriesPlaceOf } from "@sincpro/web-ui/primitives/chart/chartMarks";
import { ChartSwatch } from "@sincpro/web-ui/primitives/chart/ChartSwatch";
import type { TooltipContentProps } from "recharts";

/** What hovering (or arrowing to) a category says: its name, and each series' number. */
export function ChartReadout({
  active,
  payload,
  label,
  format,
  compare = false,
}: Partial<TooltipContentProps> & {
  format: (value: number) => string;
  /** The two series are a period and the one before it: their change is said too. */
  compare?: boolean;
}) {
  const copy = useUiCopy();
  const percent = numberFormat(copy.locale, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });
  /* The dashed bridge across a hole is no series: the plot tells of it all the same, under its
     inner key («s3 · Bs. 900»). And it tells the series in the order they were put on: one that
     was hidden and shown again came last, and a comparison read its change backwards. */
  const entries = (payload ?? [])
    .filter((entry) => entry.type !== "none")
    .sort((one, other) => seriesPlaceOf(one.dataKey) - seriesPlaceOf(other.dataKey) || 0);
  if (active !== true || entries.length === 0) return null;
  /* The full label of the category («Enero de 2025»), not the tick the axis wrote («ene»). */
  const row: unknown = entries[0]?.payload;
  const full =
    typeof row === "object" && row !== null && "label" in row ? String(row.label) : undefined;
  const heading = full ?? label ?? entries[0]?.name;
  /* Now against before, said as a change: the number a comparison is asked for. */
  const now = entries[0]?.value;
  const before = entries[1]?.value;
  const change =
    compare && typeof now === "number" && typeof before === "number" && before !== 0
      ? (now - before) / Math.abs(before)
      : null;
  return (
    <div className="max-w-xs min-w-40 rounded-control border border-line-strong bg-surface px-3 py-2 text-micro text-ink shadow-float">
      {heading === undefined || heading === "" ? null : (
        <p className="mb-1.5 truncate font-medium">{String(heading)}</p>
      )}
      <ul className="flex flex-col gap-1">
        {entries.map((entry) => {
          // A slice brings its own: the pie is ONE series of several colours.
          const own = (entry.payload as { fill?: unknown } | undefined)?.fill;
          const color =
            [entry.color, own].find((one) => typeof one === "string") ?? "var(--color-data)";
          return (
            <li key={String(entry.dataKey ?? entry.name)} className="flex items-center gap-2">
              <ChartSwatch color={color} />
              <span className="min-w-0 flex-1 truncate text-muted">{String(entry.name)}</span>
              <span className="shrink-0 tabular-nums">
                {typeof entry.value === "number" ? format(entry.value) : "—"}
              </span>
            </li>
          );
        })}
      </ul>
      {change === null ? null : (
        <p className="mt-1.5 flex items-center justify-between gap-3 border-t border-line pt-1.5">
          <span className="text-muted">{copy.chart.change}</span>
          <span className="tabular-nums">{percent.format(change)}</span>
        </p>
      )}
    </div>
  );
}
