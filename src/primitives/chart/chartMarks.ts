import {
  type ChartData,
  type ChartPoint,
  SERIES_COLORS,
} from "@sincpro/web-ui/foundations/chart";
import { extremesOf } from "@sincpro/web-ui/foundations/extremes";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";

/** One series as it is drawn: which column of the data it is, its colour, and whether a person
 *  turned it off. */
export type SeriesMark = {
  point: ChartPoint;
  index: number;
  /** Its key in the rows Recharts reads: `s0`, `s1`… */
  key: string;
  color: string;
  shown: boolean;
};

/** One slice of a pie: which category it is, what it is worth, its colour. */
export type SliceMark = { category: ChartPoint; index: number; value: number; color: string };

/** One category, in the shape Recharts reads: what its axis and its tooltip say, and the value of
 *  each series under its key. */
export type PlotRow = Record<string, string | number | null>;

/** The numbers of a chart in words: in full, and as short as an axis has room for. */
export type FigureWords = {
  format: (value: number) => string;
  tick: (value: number) => string;
};

/** What the marks of a set of series are drawn from. */
export type SeriesPlotProps = {
  data: ChartData;
  /** The series on screen: the ones nobody turned off. */
  series: readonly SeriesMark[];
  /** One on top of the other. */
  stacked: boolean;
  words: FigureWords;
  /** The accessible name of the drawing. */
  label: string;
  /** A mark was pressed: its category and its series, none when the press means all of them.
   *  Without it nothing here is pressed. */
  onPress: ((category: number, series?: number) => void) | undefined;
};

function colorOf(point: ChartPoint, index: number, isAlone: boolean): string {
  /* The tail and the previous period are context, not the subject: the de-emphasis grey. */
  if (point.rest === true || point.previous === true) return "var(--color-muted)";
  /* The current period of a comparison is the one series that matters. */
  if (point.id === "\u0000current") return "var(--color-data)";
  if (isAlone) return "var(--color-data)";
  return `var(--color-series-${String((index % SERIES_COLORS) + 1)})`;
}

const seriesKey = (index: number) => `s${String(index)}`;

/** The place of a series in its chart, by the key the plot knows it by (`s2` -> 2). */
export const seriesPlaceOf = (key: unknown): number => Number(String(key).slice(1));

/** The series of `data`, with the ones named in `hidden` turned off. */
export function seriesMarksOf(data: ChartData, hidden: ReadonlySet<string>): SeriesMark[] {
  const isAlone = data.series.length <= 1;
  return data.series.map((point, index) => ({
    point,
    index,
    key: seriesKey(index),
    color: colorOf(point, index, isAlone),
    shown: !hidden.has(point.id),
  }));
}

/** The categories of `data` as the parts of one whole: the ones worth something. */
export function sliceMarksOf(data: ChartData): SliceMark[] {
  return data.categories
    .map((category, index) => ({
      category,
      index,
      value: data.totals[index] ?? 0,
      color: colorOf(category, index, false),
    }))
    .filter((slice) => slice.value > 0);
}

/** One object per category. A hole stays `null`: it is not a zero. */
export function plotRowsOf(data: ChartData): PlotRow[] {
  return data.categories.map((category, categoryIndex) => {
    const row: PlotRow = { label: category.label, tick: category.tick ?? category.label };
    data.series.forEach((_, seriesIndex) => {
      row[seriesKey(seriesIndex)] = data.values[categoryIndex]?.[seriesIndex] ?? null;
    });
    return row;
  });
}

/** Whether any value is below zero: the plot then draws its zero, and stacks each side apart. */
export function hasNegative(data: ChartData): boolean {
  return data.values.some((row) => row.some((value) => (value ?? 0) < 0));
}

/**
 * How the numbers of `data` are written: as their measure says, else in the locale's.
 *
 * In full up to the millions (7.000, 14.000), compact from there (2,5 M): Spanish compact
 * thousands come out as «7 K» next to «14 k» on the same axis. A measure that knows its short form
 * («76 MB») says it itself.
 */
export function figureWordsOf(data: ChartData, locale: string): FigureWords {
  /* Grouping ALWAYS: Spanish writes 7000 but 14.000, and one axis cannot say both. */
  const number = numberFormat(locale, {
    maximumFractionDigits: 2,
    useGrouping: "always",
  });
  const compact = numberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const peak = extremesOf(data.values.flat().map((value) => Math.abs(value ?? 0)))?.most ?? 0;
  const { measure } = data;
  return {
    format: (value) => measure.format?.(value) ?? number.format(value),
    tick: (value) =>
      measure.formatShort?.(value) ??
      (peak >= 1_000_000 ? compact.format(value) : number.format(value)),
  };
}

/** Whether bars lie down when nobody said: a column chart with thirty customers is thirty tick
 *  labels nobody can read. */
export function barsLieDown(data: ChartData): boolean {
  const longest = extremesOf(data.categories.map((one) => one.label.length))?.most ?? 0;
  return data.categories.length > 10 || longest > 18;
}

/**
 * The values a line cannot draw by itself, one flag per category: one alone between two holes —
 * or at an edge next to one —, and the last one of the series, where it stands now.
 */
export function lonelyValuesOf(data: ChartData, seriesIndex: number): boolean[] {
  const values = data.values.map((row) => row[seriesIndex] ?? null);
  const last = values.findLastIndex((value) => value !== null);
  return values.map(
    (value, at) =>
      value !== null &&
      (at === last ||
        ((values[at - 1] ?? null) === null && (values[at + 1] ?? null) === null)),
  );
}

/** Whether a series has a hole INSIDE: no value, with one somewhere before and one after it. */
export function hasHole(data: ChartData, seriesIndex: number): boolean {
  const values = data.values.map((row) => row[seriesIndex] ?? null);
  const first = values.findIndex((value) => value !== null);
  const last = values.findLastIndex((value) => value !== null);
  return values.some((value, at) => value === null && at > first && at < last);
}
