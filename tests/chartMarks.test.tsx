import assert from "node:assert/strict";

import {
  type ChartData,
  chartFromRecord,
  type ChartPoint,
} from "@sincpro/web-ui/foundations/chart";
import { Chart } from "@sincpro/web-ui/primitives/chart/Chart";
import {
  barsLieDown,
  figureWordsOf,
  hasHole,
  hasNegative,
  lonelyValuesOf,
  plotRowsOf,
  seriesMarksOf,
  sliceMarksOf,
} from "@sincpro/web-ui/primitives/chart/chartMarks";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * What a chart decides before anything is drawn: which colour each series wears, what a line
 * cannot say by itself, how its numbers are written — and that its frame waits for the marks
 * instead of bringing Recharts with it.
 */

const point = (label: string, more: Partial<ChartPoint> = {}): ChartPoint => ({
  key: [label],
  id: label,
  label,
  ...more,
});

/** A chart of these series, each with its value per month. */
function data(
  series: Readonly<Record<string, readonly (number | null)[]>>,
  more: Partial<ChartData> = {},
): ChartData {
  const all = Object.values(series);
  const months = all[0]?.map((_, at) => point(`mes ${String(at + 1)}`)) ?? [];
  return {
    ...chartFromRecord({}, { header: "importe" }),
    categories: months,
    series: Object.keys(series).map((name) => point(name)),
    values: months.map((_, at) => all.map((values) => values[at] ?? null)),
    totals: months.map((_, at) => all.reduce((sum, values) => sum + (values[at] ?? 0), 0)),
    ...more,
  };
}

test("a series wears its colour by its place, and context is quiet", () => {
  const sold = data({ norte: [1], sur: [2] });
  const colours = (one: ChartData) => seriesMarksOf(one, new Set()).map((mark) => mark.color);
  assert.deepEqual(colours(sold), ["var(--color-series-1)", "var(--color-series-2)"]);
  assert.deepEqual(colours(data({ norte: [1] })), ["var(--color-data)"]);
  assert.deepEqual(
    colours({
      ...sold,
      series: [point("\u0000current"), point("antes", { previous: true })],
    }),
    ["var(--color-data)", "var(--color-muted)"],
  );
  // Turned off, it keeps its colour and its column: what is left is not painted again.
  const [north, south] = seriesMarksOf(sold, new Set(["norte"]));
  assert.deepEqual([north?.shown, south?.shown, south?.key], [false, true, "s1"]);
});

test("a hole is not a zero: the row says null, and the line knows where it breaks", () => {
  const sold = data({ norte: [4, null, 0, 7, null], sur: [null, 2, null, null, null] });
  assert.deepEqual(
    plotRowsOf(sold).map((row) => row["s0"]),
    [4, null, 0, 7, null],
  );
  assert.equal(hasHole(sold, 0), true);
  // Before its first value and after its last one there is nothing to bridge.
  assert.equal(hasHole(sold, 1), false);
});

test("a dot marks what a line cannot draw: a value alone, and where the series ends", () => {
  const sold = data({ norte: [4, null, 6, 7, null], sur: [1, 2, 3, 4, 5], nada: [null] });
  assert.deepEqual(lonelyValuesOf(sold, 0), [true, false, false, true, false]);
  assert.deepEqual(lonelyValuesOf(sold, 1), [false, false, false, false, true]);
  assert.deepEqual(lonelyValuesOf(sold, 2), [false, false, false, false, false]);
});

test("the parts of a whole are the ones worth something, each with its category", () => {
  const sold = data({ total: [30, 0, 70] });
  assert.deepEqual(
    sliceMarksOf(sold).map(({ category, index, value }) => [category.label, index, value]),
    [
      ["mes 1", 0, 30],
      ["mes 3", 2, 70],
    ],
  );
  assert.equal(hasNegative(sold), false);
  assert.equal(hasNegative(data({ total: [30, -1] })), true);
});

test("a number is written whole up to the millions, and as its measure says when it says", () => {
  const small = figureWordsOf(data({ total: [7000, 14000] }), "es-BO");
  assert.deepEqual([small.format(7000), small.tick(14000)], ["7.000", "14.000"]);
  const large = figureWordsOf(data({ total: [2_500_000] }), "es-BO");
  assert.equal(large.format(2_500_000), "2.500.000");
  assert.notEqual(large.tick(2_500_000), "2.500.000");

  const memory = { id: "memory", header: "memoria", additive: false };
  const own = figureWordsOf(
    data(
      { total: [7000] },
      { measure: { ...memory, format: (value) => `${String(value)} bytes` } },
    ),
    "es-BO",
  );
  assert.deepEqual([own.format(7000), own.tick(7000)], ["7000 bytes", "7.000"]);
});

test("bars lie down when their names would not be read standing", () => {
  assert.equal(barsLieDown(data({ total: [1, 2, 3] })), false);
  assert.equal(barsLieDown(data({ total: Array.from({ length: 11 }, () => 1) })), true);
  const long = data(
    { total: [1] },
    { categories: [point("Comercial Andina del Altiplano")] },
  );
  assert.equal(barsLieDown(long), true);
});

test("the frame says what it shows and keeps the room until the marks come", () => {
  const draw = (sold: ChartData, kind?: "pie") =>
    renderToStaticMarkup(<Chart data={sold} label="Ventas" kind={kind} />);
  const several = draw(data({ norte: [1, 2], sur: [3, 4] }));
  assert.match(several, /<figure aria-label="Ventas"/);
  assert.match(several, /aria-pressed="true"[^>]*>.*norte/);
  assert.match(several, /h-72[^>]*><div aria-busy="true"/);
  assert.doesNotMatch(several, /recharts/);
  // A pie's figures are the frame's: they are read with no ring yet.
  const whole = draw(data({ total: [30, 70] }), "pie");
  assert.match(whole, /aria-busy="true"/);
  assert.match(whole, /mes 2/);
  assert.match(whole, />100</);
  // Nothing to draw says so, and asks for nothing.
  assert.doesNotMatch(draw(data({ total: [0, 0] }), "pie"), /aria-busy/);
});
