"use client";

import {
  hasHole,
  hasNegative,
  lonelyValuesOf,
  plotRowsOf,
  type SeriesMark,
  type SeriesPlotProps,
} from "@sincpro/web-ui/primitives/chart/chartMarks";
import { ChartReadout } from "@sincpro/web-ui/primitives/chart/ChartReadout";
import { PlotScale } from "@sincpro/web-ui/primitives/chart/PlotScale";
import { useMemo } from "react";
import { Area, ComposedChart, Line, Tooltip } from "recharts";

/* The wash under a line: the series hue at a tenth, never a saturated block. */
const WASH = 0.1;

/** The lines of a chart, or its areas: each series along the axis. */
export function LinePlot({
  data,
  series,
  stacked,
  filled,
  words,
  label,
  onPress,
}: SeriesPlotProps & {
  /** The area under each line is washed with its colour. */
  filled: boolean;
}) {
  const rows = useMemo(() => plotRowsOf(data), [data]);
  const negative = hasNegative(data);
  return (
    <ComposedChart
      data={rows}
      responsive
      width="100%"
      height="100%"
      title={label}
      margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
      stackOffset={negative ? "sign" : "none"}
      {...(onPress === undefined
        ? {}
        : {
            onClick: (state: { activeIndex?: number | string | null | undefined }) => {
              const category = Number(state.activeIndex);
              if (Number.isInteger(category))
                onPress(category, data.series.length <= 1 ? 0 : undefined);
            },
            style: { cursor: "pointer" },
          })}
    >
      <PlotScale negative={negative} tick={words.tick} />
      <Tooltip
        isAnimationActive={false}
        cursor={{ stroke: "var(--color-line-strong)" }}
        content={(props) => (
          <ChartReadout {...props} format={words.format} compare={data.compare === true} />
        )}
      />
      {/* The bridges go first, under the series: across a hole, a faint dashed line says
          «nothing recorded here» without wearing the series colour. */}
      {stacked
        ? null
        : series
            .filter((one) => hasHole(data, one.index))
            .map((one) => (
              <Line
                key={`${one.point.id}\u0000gap`}
                type="monotone"
                dataKey={one.key}
                stroke="var(--color-line-strong)"
                strokeWidth={1.5}
                strokeDasharray="3 4"
                connectNulls
                dot={false}
                activeDot={false}
                legendType="none"
                tooltipType="none"
                isAnimationActive={false}
              />
            ))}
      {series.map((one) => {
        const look = {
          type: "monotone" as const,
          dataKey: one.key,
          name: one.point.label,
          stroke: one.color,
          strokeWidth: 2,
          activeDot: {
            r: 5,
            stroke: "var(--color-surface)",
            strokeWidth: 2,
            fill: one.color,
          },
          connectNulls: false,
          isAnimationActive: false,
        };
        const dot = lonelyDot(one, lonelyValuesOf(data, one.index));
        return filled ? (
          <Area
            key={one.point.id}
            {...look}
            dot={stacked ? false : dot}
            {...(stacked ? { stackId: "stack" } : {})}
            fill={one.color}
            fillOpacity={WASH}
          />
        ) : (
          <Line key={one.point.id} {...look} dot={dot} />
        );
      })}
    </ComposedChart>
  );
}

/** A dot only where the line cannot draw: a value alone between two holes, and the last one of
 *  the series — where it stands now. */
function lonelyDot(one: SeriesMark, lonely: readonly boolean[]) {
  return function Dot({ index, cx, cy }: { index?: number; cx?: number; cy?: number }) {
    return index !== undefined &&
      cx !== undefined &&
      cy !== undefined &&
      lonely[index] === true ? (
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill={one.color}
        stroke="var(--color-surface)"
        strokeWidth={2}
      />
    ) : null;
  };
}
