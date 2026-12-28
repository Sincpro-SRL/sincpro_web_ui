"use client";

import { RecordCompare } from "@sincpro/web-ui/components/listing/RecordCompare";
import { RecordReview } from "@sincpro/web-ui/components/listing/RecordReview";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { FloorPlan } from "@sincpro/web-ui/components/plan/FloorPlan";
import { RecordQueue } from "@sincpro/web-ui/components/queue/RecordQueue";
import { RecordTimeline } from "@sincpro/web-ui/components/timeline/RecordTimeline";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { Pivot } from "@sincpro/web-ui/foundations/pivot";
import { Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import {
  ChartPresentation,
  PivotPresentation,
  ReportPresentation,
} from "@sincpro/web-ui/views/list/analysisPresentations";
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
import type { ListSet, ListViewProps } from "@sincpro/web-ui/views/list/types";
import type { ListColumns } from "@sincpro/web-ui/views/list/useListColumns";
import { type ReactNode, Suspense } from "react";

/* The calendar (FullCalendar) and the gantt (SVAR) are each about a third of a list's weight,
   and most lists never show either face. Each is its own chunk, fetched the first time its
   face is SHOWN. */
const RecordCalendar = lazyComponent(() =>
  import("@sincpro/web-ui/components/calendar/RecordCalendar").then(
    (one) => one.RecordCalendar,
  ),
);
const RecordGantt = lazyComponent(() =>
  import("@sincpro/web-ui/components/gantt/RecordGantt").then((one) => one.RecordGantt),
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
          <PivotPresentation list={list} set={set} pivot={list.pivot} folded={folded} />
        )
      );
    case "chart": {
      const { chart } = list;
      if (chart?.folded === undefined && chart?.spec === undefined) return undefined;
      return <ChartPresentation list={list} set={set} chart={chart} />;
    }
    case "calendar":
      return (
        list.calendar && (
          <LoadedFace>
            <RecordCalendar {...list.calendar} items={items} keyOf={keyOf} onOpen={press} />
          </LoadedFace>
        )
      );
    case "gantt":
      return (
        list.gantt && (
          <LoadedFace>
            <RecordGantt {...list.gantt} items={items} keyOf={keyOf} onOpen={press} />
          </LoadedFace>
        )
      );
    case "timeline":
      return (
        list.timeline && (
          <div className="p-3">
            <RecordTimeline {...list.timeline} items={items} keyOf={keyOf} onOpen={press} />
          </div>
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
    <div className="p-3">
      <Suspense fallback={<Skeleton label={copy.failed.loading} />}>{children}</Suspense>
    </div>
  );
}
