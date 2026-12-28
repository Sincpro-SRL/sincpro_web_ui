"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { PivotExplorer } from "@sincpro/web-ui/components/listing/PivotExplorer";
import type { Pivot } from "@sincpro/web-ui/foundations/pivot";
import { PivotTable } from "@sincpro/web-ui/primitives/table/PivotTable";
import { levelsInUse } from "@sincpro/web-ui/views/list/derive";
import type { ListPivot, ListViewProps } from "@sincpro/web-ui/views/list/types";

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
          rows={levelsInUse(list.group)}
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
