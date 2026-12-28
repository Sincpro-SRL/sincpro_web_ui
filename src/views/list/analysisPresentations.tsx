"use client";

import { PivotExplorer } from "@sincpro/web-ui/components/listing/PivotExplorer";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { Pivot } from "@sincpro/web-ui/foundations/pivot";
import { Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { PivotTable } from "@sincpro/web-ui/primitives/table/PivotTable";
import { ReportTable } from "@sincpro/web-ui/primitives/table/ReportTable";
import { reportColumnsOf, reportRowsOf } from "@sincpro/web-ui/views/list/derive";
import type {
  ListChart,
  ListPivot,
  ListReport,
  ListSet,
  ListViewProps,
} from "@sincpro/web-ui/views/list/types";
import { Suspense, useMemo } from "react";

/**
 * Context: the presentations that draw what the set ADDS UP TO and not its records — a report, a
 * pivot, a chart. What each needs is worked out here, so a list that is looked at as rows never
 * folds a pivot nor sums a report.
 */

/* The chart (Recharts) is its own chunk too: a list that is never drawn as a chart never
   downloads it. */
const ChartExplorer = lazyComponent(() =>
  import("@sincpro/web-ui/components/listing/ChartExplorer").then((one) => one.ChartExplorer),
);

/** The levels the search bar groups by, when it groups by any. */
function levelsOf<T extends object>({ group }: ListViewProps<T>) {
  return group === undefined || group.levels.length === 0 ? undefined : group.levels;
}

/** The report declared by the domain is not SORTED from the bar: the
 *  order IS the report, and sorting a balance by amount leaves «Total
 *  Activos» in the middle. But it is GROUPED when the lines do not come
 *  declared: there the report is this set counted by the levels that
 *  are set. */
export function ReportPresentation<T extends object>({
  list: { columns, row },
  set: { piles },
  report,
}: {
  list: ListViewProps<T>;
  set: ListSet<T>;
  report: ListReport;
}) {
  const copy = useUiCopy();
  const counted = useMemo(
    () => reportRowsOf(piles, columns, row, copy.report.total),
    [piles, columns, row, copy.report.total],
  );
  return (
    <ReportTable
      /* Built from the piles, the numbers are the list's columns' — and so is how they
         are written. Declared by the domain, the columns are the domain's. */
      columns={
        report.rows === undefined ? reportColumnsOf(report.columns, columns) : report.columns
      }
      rows={report.rows ?? counted}
      defaultOpen={report.defaultOpen}
      onCell={report.onCell}
      height={report.height}
    />
  );
}

/** Explored — the person moves the axes, and its rows follow the search bar's grouping — or the
 *  grid as it was folded. */
export function PivotPresentation<T extends object>({
  list,
  set,
  pivot,
  folded,
}: {
  list: ListViewProps<T>;
  set: ListSet<T>;
  pivot: ListPivot<T>;
  folded: Pivot;
}) {
  const { spec, fields } = pivot;
  if (spec !== undefined && fields !== undefined)
    return (
      <div className="p-3">
        <PivotExplorer
          items={set.items}
          of={spec.of}
          fields={fields}
          measures={spec.measures}
          defaultMeasures={pivot.defaultMeasures}
          rows={levelsOf(list)}
          defaultRows={spec.rows}
          defaultColumns={spec.columns}
          onCell={pivot.onCell}
          height={pivot.height}
        />
      </div>
    );
  /* The pivot receives the grid and nothing else: there is no selection to pass it
     —a checkbox per bucket would choose things that are not records—, no
     order —each axis comes in the order of its keys— and no columns
     menu, because the columns are an axis and not a list of fields that
     can be hidden one by one. */
  return <PivotTable pivot={folded} onCell={pivot.onCell} height={pivot.height} />;
}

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
  const copy = useUiCopy();
  const { spec } = chart;
  return (
    <div className="p-3">
      <Suspense fallback={<Skeleton label={copy.failed.loading} />}>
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
          levels={levelsOf(list)}
          onPoint={chart.onPoint}
          height={chart.height}
          fileName={chart.fileName}
          label={list.identity?.title}
        />
      </Suspense>
    </div>
  );
}
