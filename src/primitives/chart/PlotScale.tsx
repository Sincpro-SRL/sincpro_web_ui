import { CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";

const TICK = { fill: "currentColor" };

/**
 * What the marks of a plot are read against: the grid, its two axes, and the zero when something
 * is below it.
 */
export function PlotScale({
  horizontal = false,
  labelled = false,
  negative,
  tick,
}: {
  /** The bars lie down: the values go along the bottom. */
  horizontal?: boolean;
  /** Every mark says its number: the value axis and its grid would say it twice. */
  labelled?: boolean;
  negative: boolean;
  tick: (value: number) => string;
}) {
  const values = {
    type: "number" as const,
    tickFormatter: tick,
    tick: TICK,
    tickLine: false,
    axisLine: false,
    hide: labelled,
  };
  const categories = {
    type: "category" as const,
    dataKey: "tick",
    tick: TICK,
    tickLine: false,
    axisLine: { stroke: "var(--color-line-strong)" },
  };
  return (
    <>
      {labelled ? null : (
        <CartesianGrid
          vertical={horizontal}
          horizontal={!horizontal}
          stroke="var(--color-line)"
        />
      )}
      {horizontal ? (
        <>
          <XAxis {...values} />
          <YAxis {...categories} width="auto" interval={0} />
        </>
      ) : (
        <>
          {/* Every Nth tick, the same N all along: an axis that skips unevenly reads as
              missing periods. */}
          <XAxis {...categories} interval="equidistantPreserveStart" minTickGap={12} />
          <YAxis {...values} width="auto" />
        </>
      )}
      {negative ? (
        <ReferenceLine
          {...(horizontal ? { x: 0 } : { y: 0 })}
          stroke="var(--color-line-strong)"
        />
      ) : null}
    </>
  );
}
