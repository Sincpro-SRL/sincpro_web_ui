"use client";

import type { ChartKind } from "@sincpro/web-ui/foundations/chart";
import { BarPlot } from "@sincpro/web-ui/primitives/chart/BarPlot";
import type { SeriesPlotProps } from "@sincpro/web-ui/primitives/chart/chartMarks";
import { LinePlot } from "@sincpro/web-ui/primitives/chart/LinePlot";
import { RingPlot, type RingPlotProps } from "@sincpro/web-ui/primitives/chart/RingPlot";
import { memo } from "react";

export type ChartPlotProps =
  | ({ kind: "pie" } & RingPlotProps)
  | ({ kind: Exclude<ChartKind, "pie">; horizontal: boolean } & SeriesPlotProps);

/**
 * The marks of a chart, whatever their kind: the one module that reaches Recharts, so a chart is
 * its frame until this comes.
 *
 * Context: Recharts draws its whole tree again every time it is handed one, and a chart sits in
 * boards and lists that draw for reasons of their own. Handed the same, it is left alone.
 */
export const ChartPlot = memo(function ChartPlot(props: ChartPlotProps) {
  if (props.kind === "pie") return <RingPlot {...props} />;
  const { kind, ...plot } = props;
  if (kind === "bar") return <BarPlot {...plot} />;
  return <LinePlot {...plot} filled={kind === "area" || plot.stacked} />;
});
