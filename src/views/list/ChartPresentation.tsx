"use client";

import { ChartExplorer } from "@sincpro/web-ui/components/listing/ChartExplorer";
import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { levelsInUse } from "@sincpro/web-ui/views/list/derive";
import type { ListChart, ListViewProps } from "@sincpro/web-ui/views/list/types";

/** Odoo's graph view. Its levels follow the search bar's grouping, like the pivot's
 *  rows: the first along the axis, the rest as series. */
export function ChartPresentation<T extends object>({
  list,
  set,
  chart,
}: {
  list: ListViewProps<T>;
  set: ListSet<T>;
  chart: ListChart<T>;
}) {
  const { spec } = chart;
  return (
    <div className="p-3">
      <ChartExplorer<T>
        folded={chart.folded}
        items={spec === undefined ? undefined : set.items}
        of={spec?.of}
        measures={spec?.measures}
        defaultCategories={spec?.rows}
        defaultSeries={spec?.columns}
        labelOf={spec?.labelOf}
        fields={chart.fields}
        defaultMeasure={chart.defaultMeasure}
        defaultKind={chart.kind}
        defaultMeasures={chart.defaultMeasures}
        defaultStacked={chart.stacked}
        defaultCumulative={chart.cumulative}
        defaultOrder={chart.order}
        compare={chart.compare}
        levels={levelsInUse(list.group)}
        onPoint={chart.onPoint}
        height={chart.height}
        fileName={chart.fileName}
        label={list.identity?.title}
      />
    </div>
  );
}
