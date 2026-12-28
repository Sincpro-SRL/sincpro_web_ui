"use client";

import type { ChartData, ChartKind } from "@sincpro/web-ui/foundations/chart";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { PivotKey } from "@sincpro/web-ui/foundations/pivot";
import {
  barsLieDown,
  type FigureWords,
  figureWordsOf,
  type SeriesMark,
  seriesMarksOf,
  sliceMarksOf,
} from "@sincpro/web-ui/primitives/chart/chartMarks";
import { ChartSwatch } from "@sincpro/web-ui/primitives/chart/ChartSwatch";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { type CSSProperties, type ReactNode, useCallback, useMemo, useState } from "react";

/* What draws the marks (Recharts), fetched the first time a chart is on screen: the frame keeps
   their room, so nothing moves when they come. */
const ChartPlot = lazyComponent(
  () => import("@sincpro/web-ui/primitives/chart/ChartPlot").then((one) => one.ChartPlot),
  () => <div aria-busy="true" className="size-full" />,
);

export type ChartProps = {
  data: ChartData;
  kind?: ChartKind;
  /** Series one on top of the other (bars), or areas stacked (lines). */
  stacked?: boolean;
  /** Bars lying down. By default they lie down when the names are long or many — a column
   *  chart with thirty customers is thirty unreadable tick labels. */
  horizontal?: boolean;
  /** A bar, a point or a slice was pressed: open what fell there. `series` is absent when
   *  the press means every series (a point of a line with several). */
  onPoint?: (category: PivotKey, series?: PivotKey) => void;
  /** The accessible name: what this chart shows. */
  label: string;
  /** The plot's height. By default the chart decides: lying bars grow with their rows. */
  height?: number | string;
};

const NOTHING: ReadonlySet<string> = new Set();

/**
 * A CHART: the numbers of a set, as marks — bars, lines or a pie.
 *
 * Context: «series» used to be a column of 6 px progress bars stretched across the page, the
 * number 1,200 px away from its bar, and an empty bin drawn with a stub as if it had data. It
 * answered one question (how one column spreads) and Odoo's graph view answers the one an
 * ERP actually asks: the set split by one field, maybe by a second, and a measure in each
 * crossing. That is a pivot, so this draws `ChartData`, which `chartFromPivot` reads off any
 * `Pivot` — records, a dataset, or one folded by the server.
 *
 * Drawn with Recharts (SVG): its fills take `var(--color-*)`, so a token and the dark theme
 * reach the marks with no re-render, which no canvas engine does. What it draws follows the
 * system's chart rules — thin marks (≤ 24 px), a 4 px rounded data end and square at the
 * baseline, hairline solid grid, text in text tokens and never in a series colour, one hue
 * for one series (`data`), the categorical palette only from two, a legend only from two,
 * and no animation: a chart that moves when it loads is decoration (MOTION in tokens.css).
 *
 * ── What made it look unfinished, and the rule each fix keeps ─────────
 *
 *  - A time axis writes the SHORT tick («ene», «T1», `ChartPoint.tick`) and spaces them
 *    evenly: «Enero de 2025» twelve times did not fit, and the axis dropped months at random.
 *  - A line has no dot on every value — the line IS the values; the hover says each one. A
 *    dot marks only what a line cannot draw: a value alone between two holes, and where the
 *    series ends (where it is now).
 *  - A hole is drawn as a hole WITH a mark: a faint dashed bridge across it, never the series
 *    colour. A bare gap read as a broken chart, not as «nothing was recorded here».
 *  - When every bar carries its number at the tip, the value axis and its grid go: they
 *    would say the same thing twice. The axis stays whenever any value is unlabelled.
 *  - The ticks read the measure's short form (`formatShort`: «76 MB»), not a bare number.
 *
 * A primitive: it knows nothing about lists or toolbars. `ChartExplorer` puts the controls
 * around it; anyone can draw it alone with a `ChartData`.
 */
export function Chart({
  data,
  kind = "bar",
  stacked = false,
  horizontal,
  onPoint,
  label,
  height,
}: ChartProps) {
  const copy = useUiCopy();
  /* The series a person turned off. Kept through a change of kind: it is the same question. */
  const [hidden, setHidden] = useState(NOTHING);
  const words = useMemo(() => figureWordsOf(data, copy.locale), [data, copy.locale]);
  const marks = useMemo(() => seriesMarksOf(data, hidden), [data, hidden]);

  const pressed = useLatest({ data, onPoint });
  const open = useCallback(
    (categoryIndex: number, seriesIndex?: number) => {
      const { data, onPoint } = pressed.current;
      const category = data.categories[categoryIndex];
      if (category === undefined || category.rest === true) return;
      if (seriesIndex === undefined) return onPoint?.(category.key);
      const series = data.series[seriesIndex];
      /* The tail and the previous period are not records of THIS set: nothing to open. */
      if (series === undefined || series.rest === true || series.previous === true) return;
      onPoint?.(category.key, series.key);
    },
    [pressed],
  );
  const onPress = onPoint === undefined ? undefined : open;

  if (data.categories.length === 0 || data.series.length === 0)
    return <Empty sentence={copy.chart.empty} />;

  const count = data.hiddenSeries + data.hiddenCategories;
  const note =
    count === 0 ? null : (
      <p className="text-micro text-muted">{fillCopy(copy.chart.hidden, { count })}</p>
    );
  if (kind === "pie")
    return (
      <SliceFigure data={data} words={words} label={label} onPress={onPress} note={note} />
    );
  return (
    <SeriesFigure
      data={data}
      kind={kind}
      marks={marks}
      stacked={stacked}
      horizontal={kind === "bar" && (horizontal ?? barsLieDown(data))}
      words={words}
      label={label}
      height={height}
      onPress={onPress}
      onToggle={(id) =>
        setHidden((current) => {
          const next = new Set(current);
          if (!next.delete(id)) next.add(id);
          return next;
        })
      }
      note={note}
    />
  );
}

/** Bars and lines: the key to the colours, and the plot. */
function SeriesFigure({
  data,
  kind,
  marks,
  stacked: asked,
  horizontal,
  words,
  label,
  height,
  onPress,
  onToggle,
  note,
}: {
  data: ChartData;
  kind: Exclude<ChartKind, "pie">;
  marks: readonly SeriesMark[];
  stacked: boolean;
  horizontal: boolean;
  words: FigureWords;
  label: string;
  height: number | string | undefined;
  onPress: ((category: number, series?: number) => void) | undefined;
  onToggle: (id: string) => void;
  note: ReactNode;
}) {
  const shown = useMemo(() => marks.filter((one) => one.shown), [marks]);
  const isAlone = marks.length <= 1;
  /* Stacking one series is the series: it would only cost the rounded tip and the number. */
  const stacked = asked && !isAlone && data.compare !== true;
  const barsPerCategory = stacked || shown.length <= 1 ? 1 : shown.length;
  const size: CSSProperties =
    height !== undefined
      ? { height }
      : horizontal
        ? {
            height: `${String(data.categories.length * (1 + barsPerCategory * 0.75) + 3)}rem`,
          }
        : {};
  return (
    <figure aria-label={label} className="flex min-w-0 flex-col gap-3">
      {isAlone ? null : (
        <ChartLegend marks={marks} line={kind !== "bar"} onToggle={onToggle} />
      )}
      <div
        className={`min-w-0 text-micro text-muted ${height === undefined && !horizontal ? "h-72" : ""}`}
        style={size}
      >
        <ChartPlot
          kind={kind}
          data={data}
          series={shown}
          stacked={stacked}
          horizontal={horizontal}
          words={words}
          label={label}
          onPress={onPress}
        />
      </div>
      {note}
    </figure>
  );
}

/** At the top right, where the eye ends the title: the key to the colours, out of the way of the
 *  plot's own reading from the left. Pressed, a series is turned off. */
function ChartLegend({
  marks,
  line,
  onToggle,
}: {
  marks: readonly SeriesMark[];
  /** The marks are lines: so are the swatches. */
  line: boolean;
  onToggle: (id: string) => void;
}) {
  const words = useUiCopy().chart;
  const shown = marks.filter((one) => one.shown).length;
  return (
    <ul className="flex min-w-0 flex-wrap items-center justify-end gap-x-1 gap-y-1">
      {marks.map((one) => (
        <li key={one.point.id} className="min-w-0">
          <button
            type="button"
            aria-pressed={one.shown}
            aria-label={fillCopy(one.shown ? words.hideSeries : words.showSeries, {
              name: one.point.label,
            })}
            /* The last one on cannot be turned off: a chart with nothing on it reads
               as broken, not as «you hid everything». */
            disabled={one.shown && shown === 1}
            onClick={() => onToggle(one.point.id)}
            className={`inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-control px-1.5 py-0.5 text-meta transition-colors duration-(--duration-instant) outline-0 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-primary ${
              one.shown ? "text-ink" : "text-muted line-through"
            }`}
          >
            <ChartSwatch
              color={one.shown ? one.color : "var(--color-line-strong)"}
              line={line}
            />
            <span className="truncate">{one.point.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The pie: one whole, split — its ring, the whole in the hole, and what each part is worth. */
function SliceFigure({
  data,
  words,
  label,
  onPress,
  note,
}: {
  data: ChartData;
  words: FigureWords;
  label: string;
  onPress: ((category: number) => void) | undefined;
  note: ReactNode;
}) {
  const copy = useUiCopy();
  const slices = useMemo(() => sliceMarksOf(data), [data]);
  /* A part below zero is no part of a whole. */
  if (data.totals.some((value) => (value ?? 0) < 0))
    return <Empty sentence={copy.chart.pieNegative} />;
  const whole = slices.reduce((total, slice) => total + slice.value, 0);
  if (whole === 0) return <Empty sentence={copy.chart.empty} />;
  const percent = numberFormat(copy.locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });
  return (
    /* The pie asks ITS width, not the window's: in a narrow board tile the legend goes
       under the ring instead of being squeezed beside it. */
    <figure aria-label={label} className="@container flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col items-center gap-6 @lg:flex-row">
        <div className="relative aspect-square w-full max-w-64 shrink-0">
          <ChartPlot
            kind="pie"
            slices={slices}
            words={words}
            label={label}
            onPress={onPress}
          />
          {/* The whole, where the hole is: what the parts are parts of. */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-title font-semibold text-ink">{words.format(whole)}</span>
            <span className="text-micro text-muted">{data.measure.header}</span>
          </div>
        </div>
        <ul className="flex w-full max-w-sm min-w-0 flex-col gap-1.5" aria-label={label}>
          {slices.map((slice) => (
            <li key={slice.category.id} className="flex min-w-0 items-center gap-2 text-meta">
              <ChartSwatch color={slice.color} />
              <span className="min-w-0 flex-1 truncate text-ink">{slice.category.label}</span>
              <span className="shrink-0 text-ink tabular-nums">
                {words.format(slice.value)}
              </span>
              <span className="w-12 shrink-0 text-right text-muted tabular-nums">
                {percent.format(slice.value / whole)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {note}
    </figure>
  );
}
