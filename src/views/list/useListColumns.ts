"use client";

import {
  type ColumnControl,
  useColumnControl,
} from "@sincpro/web-ui/components/listing/columns";
import { visibleColumns } from "@sincpro/web-ui/components/listing/columnSpecs";
import { specsFromColumns } from "@sincpro/web-ui/components/listing/columnSpecs";
import { arrangeColumns } from "@sincpro/web-ui/primitives/table/columnLayout";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import { groupedColumnIds } from "@sincpro/web-ui/views/list/columns";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useMemo } from "react";

/** A list's columns: who controls them, and the ones on screen in the person's order. */
export type ListColumns<T extends object> = {
  control: ColumnControl;
  /** What the table draws, and the sheet built from the same columns; `undefined` without any. */
  shown: readonly DataColumn<T>[] | undefined;
};

export function useListColumns<T extends object>({
  columns,
  visibleColumnIds,
  onVisibleColumnIdsChange,
  arrangeable,
  columnLayout,
  onColumnLayoutChange,
  group,
}: ListViewProps<T>): ListColumns<T> {
  const specs = useMemo(() => specsFromColumns(columns ?? [], false), [columns]);
  const control = useColumnControl(specs, {
    visibleIds: visibleColumnIds,
    onVisibleIdsChange: onVisibleColumnIdsChange,
    arrangeable,
    layout: columnLayout,
    onLayoutChange: onColumnLayoutChange,
  });
  if (columns === undefined) return { control, shown: undefined };
  /* Grouping by a hidden column would leave buckets whose criterion is not seen.
     With N levels there are N columns, and all are restored. It is the ONLY thing for which
     we need to know which column answers for a field: the table no longer groups
     by columns, it groups by levels. */
  const grouped = group === undefined ? [] : groupedColumnIds(group, columns);
  const restored = grouped.filter((id) => !control.visibleIds.includes(id));
  const ids =
    restored.length === 0 ? control.visibleIds : [...control.visibleIds, ...restored];
  return { control, shown: arrangeColumns(visibleColumns(columns, ids), control.layout) };
}
