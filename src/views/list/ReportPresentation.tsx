"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { ReportTable } from "@sincpro/web-ui/primitives/table/ReportTable";
import { reportColumnsOf, reportRowsOf } from "@sincpro/web-ui/views/list/derive";
import type { ListReport, ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useMemo } from "react";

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
