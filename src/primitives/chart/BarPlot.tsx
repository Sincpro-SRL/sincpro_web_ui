"use client";

import {
  hasNegative,
  plotRowsOf,
  type SeriesPlotProps,
} from "@sincpro/web-ui/primitives/chart/chartMarks";
import { ChartReadout } from "@sincpro/web-ui/primitives/chart/ChartReadout";
import { PlotScale } from "@sincpro/web-ui/primitives/chart/PlotScale";
import { useMemo } from "react";
import { Bar, BarChart, LabelList, Tooltip } from "recharts";

const MAX_BAR = 24;
const RADIUS = 4;

/** The bars of a chart: standing, or lying down with the names at their left. */
export function BarPlot({
  data,
  series,
  stacked,
  horizontal,
  words,
  label,
  onPress,
}: SeriesPlotProps & { horizontal: boolean }) {
  const rows = useMemo(() => plotRowsOf(data), [data]);
  const negative = hasNegative(data);
  /* The value rides the tip of its bar when there is ONE series: the axis gives the scale,
     the tip gives the number, and nobody has to hover thirty bars to read them. With
     several series it would be a number on every mark, which is noise. */
  const tips =
    !stacked && series.length === 1 && (horizontal || data.categories.length <= 12);
  const shape = stacked
    ? { stackId: "stack", stroke: "var(--color-surface)", strokeWidth: 1 }
    : {
        radius: (horizontal ? [0, RADIUS, RADIUS, 0] : [RADIUS, RADIUS, 0, 0]) as [
          number,
          number,
          number,
          number,
        ],
      };
  return (
    <BarChart
      data={rows}
      layout={horizontal ? "vertical" : "horizontal"}
      responsive
      width="100%"
      height="100%"
      title={label}
      barGap={2}
      barCategoryGap="20%"
      margin={{
        top: tips && !horizontal ? 20 : 8,
        right: tips && horizontal ? 56 : 8,
        bottom: 0,
        left: 0,
      }}
      stackOffset={negative ? "sign" : "none"}
    >
      <PlotScale
        horizontal={horizontal}
        labelled={tips}
        negative={negative}
        tick={words.tick}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: "var(--color-ink)", fillOpacity: 0.04 }}
        content={(props) => (
          <ChartReadout {...props} format={words.format} compare={data.compare === true} />
        )}
      />
      {series.map((one) => (
        <Bar
          key={one.point.id}
          dataKey={one.key}
          name={one.point.label}
          fill={one.color}
          maxBarSize={MAX_BAR}
          isAnimationActive={false}
          {...shape}
          cursor={onPress === undefined ? "default" : "pointer"}
          onClick={
            onPress === undefined
              ? undefined
              : (_: unknown, category: number) => onPress(category, one.index)
          }
        >
          {tips ? (
            <LabelList
              dataKey={one.key}
              content={(props) => (
                <BarTip
                  viewBox={props.viewBox}
                  value={props.value}
                  horizontal={horizontal}
                  format={words.format}
                />
              )}
            />
          ) : null}
        </Bar>
      ))}
    </BarChart>
  );
}

/**
 * The number at the tip of a bar, on ONE line. Recharts' own label wraps to the bar's
 * width, which breaks «Bs. 51.100» in two over a 24 px bar.
 */
function BarTip({
  viewBox,
  value,
  horizontal,
  format,
}: {
  viewBox: unknown;
  value: unknown;
  horizontal: boolean;
  format: (value: number) => string;
}) {
  if (typeof value !== "number" || typeof viewBox !== "object" || viewBox === null)
    return null;
  const box = viewBox as { x?: number; y?: number; width?: number; height?: number };
  const { x = 0, y = 0, width = 0, height = 0 } = box;
  /* A negative bar has its tip on the other side of the zero. */
  const below = value < 0;
  return horizontal ? (
    <text
      x={below ? x + width - 6 : x + width + 6}
      y={y + height / 2}
      textAnchor={below ? "end" : "start"}
      dominantBaseline="central"
      fill="var(--color-ink)"
      className="tabular-nums"
    >
      {format(value)}
    </text>
  ) : (
    <text
      x={x + width / 2}
      y={below ? y + height + 6 : y - 6}
      textAnchor="middle"
      dominantBaseline={below ? "hanging" : "auto"}
      fill="var(--color-ink)"
      className="tabular-nums"
    >
      {format(value)}
    </text>
  );
}
