"use client";

import type { FigureWords, SliceMark } from "@sincpro/web-ui/primitives/chart/chartMarks";
import { ChartReadout } from "@sincpro/web-ui/primitives/chart/ChartReadout";
import { Cell, Pie, PieChart, Tooltip } from "recharts";

export type RingPlotProps = {
  slices: readonly SliceMark[];
  words: FigureWords;
  /** The accessible name of the drawing. */
  label: string;
  /** A slice was pressed: its category. Without it nothing here is pressed. */
  onPress: ((category: number) => void) | undefined;
};

/** The ring of a pie: one whole, split. Its hole is the frame's, which writes the whole there. */
export function RingPlot({ slices, words, label, onPress }: RingPlotProps) {
  return (
    <PieChart responsive width="100%" height="100%" title={label}>
      <Pie
        data={slices.map((slice) => ({ name: slice.category.label, value: slice.value }))}
        dataKey="value"
        nameKey="name"
        innerRadius="62%"
        outerRadius="98%"
        /* From twelve o'clock, clockwise: how a whole is read. */
        startAngle={90}
        endAngle={-270}
        stroke="var(--color-surface)"
        strokeWidth={2}
        isAnimationActive={false}
        onClick={
          onPress === undefined
            ? undefined
            : (_: unknown, at: number) => onPress(slices[at]?.index ?? -1)
        }
        cursor={onPress === undefined ? "default" : "pointer"}
      >
        {slices.map((slice) => (
          <Cell key={slice.category.id} fill={slice.color} />
        ))}
      </Pie>
      <Tooltip
        isAnimationActive={false}
        content={(props) => <ChartReadout {...props} format={words.format} />}
      />
    </PieChart>
  );
}
