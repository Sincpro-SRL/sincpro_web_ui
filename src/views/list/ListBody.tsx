"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { RecordCompare } from "@sincpro/web-ui/components/listing/RecordCompare";
import { RecordReview } from "@sincpro/web-ui/components/listing/RecordReview";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { FloorPlan } from "@sincpro/web-ui/components/plan/FloorPlan";
import { RecordQueue } from "@sincpro/web-ui/components/queue/RecordQueue";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { Pivot } from "@sincpro/web-ui/foundations/pivot";
import { Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { sheetFromColumns } from "@sincpro/web-ui/views/list/derive";
import {
  SheetPresentation,
  TablePresentation,
} from "@sincpro/web-ui/views/list/presentations";
import {
  BoardPresentation,
  RowsPresentation,
  TilesPresentation,
} from "@sincpro/web-ui/views/list/recordPresentations";
import { ReportPresentation } from "@sincpro/web-ui/views/list/ReportPresentation";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import type { ListColumns } from "@sincpro/web-ui/views/list/useListColumns";
import { type ReactNode, Suspense } from "react";

/* The faces most lists never show, and what each would add to all of them: the calendar
   (FullCalendar) and the gantt (SVAR), about a third of a list each; the chart (Recharts), more;
   the timeline, a quarter — it brings the date picker —; the pivot. Each is its own chunk,
   fetched the first time its face is SHOWN. */
const RecordCalendar = lazyComponent(() =>
  import("@sincpro/web-ui/components/calendar/RecordCalendar").then(
    (one) => one.RecordCalendar,
  ),
);
const RecordGantt = lazyComponent(() =>
  import("@sincpro/web-ui/components/gantt/RecordGantt").then((one) => one.RecordGantt),
);
const RecordTimeline = lazyComponent(() =>
  import("@sincpro/web-ui/components/timeline/RecordTimeline").then(
    (one) => one.RecordTimeline,
  ),
);
const PivotPresentation = lazyComponent(() =>
  import("@sincpro/web-ui/views/list/PivotPresentation").then((one) => one.PivotPresentation),
);
const ChartPresentation = lazyComponent(() =>
  import("@sincpro/web-ui/views/list/ChartPresentation").then((one) => one.ChartPresentation),
);

type ListBodyProps<T extends object> = {
  list: ListViewProps<T>;
  set: ListSet<T>;
  columns: ListColumns<T>;
  present: ListPresent;
  /** The pivot's grid, when it is the face shown and has one. */
  folded: Pivot | undefined;
};

/** WHICH face draws the set. How each draws it is its own component's. */
export function ListBody<T extends object>(props: ListBodyProps<T>) {
  const { list, set, present } = props;
  const face = list.faces?.find((one) => one.id === present);
  if (face !== undefined) return face.render(set);
  return faceOf(props) ?? <RowsPresentation list={list} set={set} />;
}

/** The face asked for, when the list declares what it draws from; else `undefined`, and the list
 *  is its rows. */
function faceOf<T extends object>({
  list,
  set,
  columns,
  present,
  folded,
}: ListBodyProps<T>): ReactNode {
  const { items, keyOf, press } = set;
  switch (present) {
    case "compare":
      return list.compare && <RecordCompare<T> {...list.compare} set={set} />;
    case "review":
      return list.review && <RecordReview<T> {...list.review} set={set} />;
    case "plan":
      return list.plan && <FloorPlan<T> {...list.plan} set={set} />;
    case "queue":
      return list.queue && <RecordQueue<T> {...list.queue} set={set} />;
    case "table":
      return (
        columns.shown && (
          <TablePresentation list={list} set={set} columns={columns} shown={columns.shown} />
        )
      );
    case "sheet": {
      const spec = list.sheet ?? sheetFromColumns(columns.shown);
      return spec && <SheetPresentation list={list} set={set} spec={spec} />;
    }
    case "report":
      return list.report && <ReportPresentation list={list} set={set} report={list.report} />;
    case "pivot":
      return (
        list.pivot &&
        folded && (
          <LoadedFace>
            <PivotPresentation list={list} set={set} pivot={list.pivot} folded={folded} />
          </LoadedFace>
        )
      );
    case "chart": {
      const { chart } = list;
      if (chart?.folded === undefined && chart?.spec === undefined) return undefined;
      return (
        <LoadedFace>
          <ChartPresentation list={list} set={set} chart={chart} />
        </LoadedFace>
      );
    }
    case "calendar":
      return (
        list.calendar && (
          <LoadedFace>
            <div className="p-3">
              <RecordCalendar {...list.calendar} items={items} keyOf={keyOf} onOpen={press} />
            </div>
          </LoadedFace>
        )
      );
    case "gantt":
      return (
        list.gantt && (
          <LoadedFace>
            <div className="p-3">
              <RecordGantt {...list.gantt} items={items} keyOf={keyOf} onOpen={press} />
            </div>
          </LoadedFace>
        )
      );
    case "timeline":
      return (
        list.timeline && (
          <LoadedFace>
            <div className="p-3">
              <RecordTimeline {...list.timeline} items={items} keyOf={keyOf} onOpen={press} />
            </div>
          </LoadedFace>
        )
      );
    case "tiles":
      return <TilesPresentation list={list} set={set} />;
    case "board":
      return <BoardPresentation list={list} set={set} />;
    default:
      return undefined;
  }
}

/** A face that is its own chunk: the list waits for it where it will be drawn. */
function LoadedFace({ children }: { children: ReactNode }) {
  const copy = useUiCopy();
  return (
    <Suspense
      fallback={
        <div className="p-3">
          <Skeleton label={copy.failed.loading} />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
