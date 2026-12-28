"use client";

import { ColumnsMenu } from "@sincpro/web-ui/components/listing/ColumnsMenu";
import { ListingBar } from "@sincpro/web-ui/components/listing/ListingBar";
import type { BuiltInPresent, ListPresent } from "@sincpro/web-ui/components/listing/set";
import { SortMenu } from "@sincpro/web-ui/components/listing/SortMenu";
import type { SortField } from "@sincpro/web-ui/components/listing/SortPanel";
import {
  type ViewOption,
  ViewSwitcher,
} from "@sincpro/web-ui/components/listing/ViewSwitcher";
import { Breadcrumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { Density } from "@sincpro/web-ui/foundations/types";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { useViewStyle, type ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { Metric, Metrics } from "@sincpro/web-ui/primitives/value/Metric";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import type { ListColumns } from "@sincpro/web-ui/views/list/useListColumns";
import type { ListDockPlaces } from "@sincpro/web-ui/views/list/useListDock";
import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  CalendarRange,
  ChartColumnBig,
  ChartGantt,
  Columns2,
  Grid3x3,
  LayoutDashboard,
  LayoutGrid,
  List,
  ListOrdered,
  MapPin,
  ScanSearch,
  Sheet,
  Sigma,
  SquareKanban,
  Table2,
} from "lucide-react";
import { Fragment, type ReactNode } from "react";

const PRESENT_ICONS: Record<BuiltInPresent, LucideIcon> = {
  rows: List,
  table: Table2,
  board: SquareKanban,
  tiles: LayoutGrid,
  sheet: Sheet,
  /* The sigma and not a table icon: what sets a report apart from the other
     four is that it SUMS. */
  report: Sigma,
  /* The grid: two axes, and what matters is inside. */
  pivot: Grid3x3,
  /* The same pivot, drawn. */
  chart: ChartColumnBig,
  calendar: CalendarDays,
  gantt: ChartGantt,
  timeline: CalendarRange,
  compare: Columns2,
  review: ScanSearch,
  map: MapPin,
  plan: LayoutDashboard,
  queue: ListOrdered,
};

const isBuiltIn = (id: ListPresent): id is BuiltInPresent => Object.hasOwn(PRESENT_ICONS, id);

/** What the switcher offers, in the order the tree wrote it — the application's own faces among
 *  the package's. */
function optionsOf<T extends object>(
  offered: readonly ListPresent[],
  faces: ListViewProps<T>["faces"],
  copy: UiCopy,
): readonly ViewOption[] {
  return offered.flatMap((id): ViewOption[] => {
    const own = faces?.find((one) => one.id === id);
    if (own !== undefined) {
      const label = own.label === "" && isBuiltIn(id) ? copy.present[id] : own.label;
      return [{ id, label, icon: own.icon }];
    }
    return isBuiltIn(id) ? [{ id, label: copy.present[id], icon: PRESENT_ICONS[id] }] : [];
  });
}

/** How the set is looked at — its order, its columns, its face —, at the end of the bar;
 *  `undefined` when there is nothing to choose. */
function viewControlsOf<T extends object>({
  list,
  columns: { control },
  present,
  offered,
  surface,
  copy,
}: {
  list: ListViewProps<T>;
  columns: ListColumns<T>;
  present: ListPresent;
  offered: readonly ListPresent[];
  surface: Surface | undefined;
  copy: UiCopy;
}): ReactNode {
  const { sheet, report, sortable, sort, onSortChange, views, faces, onPresentChange } = list;
  /* The columns menu applies in `table` and in the DERIVED sheet —both
     draw the columns the code declared—, and not in the raw-data sheet
     nor in the report: there the columns come from the file or are the
     periods, and there is none the code could offer to hide. */
  const drawsColumns = present === "table" || (present === "sheet" && sheet === undefined);
  const columnsMenu =
    drawsColumns && (control.hasOptional || control.arrange !== undefined) ? (
      <ColumnsMenu control={control} surface={surface} />
    ) : null;

  /* SORTING. The control goes in the bar and not inside the table because the order
     belongs to the SET, like the levels and what is folded: switching
     presentation cannot lose it, and in rows, board and sheet there are no
     headers to click on.

     A report whose rows the domain DECLARED is not sorted: there
     the order is the report —«Total activos» has to come after the
     assets— and reordering it by amount destroys it. One built from the buckets is, because it
     is not a hierarchy someone wrote: it is this same set, counted.

     The pivot is not sorted from the bar either, for its own reason — and the chart, which is
     the pivot drawn: its rows are not the set's rows. Each axis is in the order of its
     keys, and sorting the records below does not sort the buckets above —
     offering it would be a control that moves and changes nothing. */
  const isDeclaredReport = present === "report" && report?.rows !== undefined;
  const isSortable = !isDeclaredReport && present !== "pivot" && present !== "chart";
  const sortMenu =
    sortable === undefined || sortable.length === 0 || !isSortable ? null : (
      <SortMenu
        fields={sortable as readonly SortField<never>[]}
        sort={sort ?? []}
        onSortChange={(next) => onSortChange?.(next)}
        surface={surface}
      />
    );

  const options = optionsOf(offered, faces, copy);
  const switcher =
    views ??
    (options.length > 1 ? (
      <ViewSwitcher
        options={options}
        current={present}
        onSelect={onPresentChange}
        surface={surface}
      />
    ) : undefined);
  if (columnsMenu === null && sortMenu === null && switcher === undefined) return undefined;
  return (
    <>
      {sortMenu}
      {columnsMenu}
      {switcher}
    </>
  );
}

/** Where the list's counters are read. In the modern style they are mini stats under the bar —
 *  with the metrics, where a list's numbers are read —, not words beside its trail, where they
 *  read as more crumbs. */
function countsBelow<T extends object>(
  { embedded = false }: ListViewProps<T>,
  look: ViewStyle,
  density: Density,
): boolean {
  return look === "modern" && !embedded && density === "comfortable";
}

/** The bar of a list; `undefined` when an embedded one has nothing to offer in it. */
export function useListBar<T extends object>({
  list,
  columns,
  present,
  offered,
  surface,
  dock: { actions, selectionPill, isSelectionFloating },
}: {
  list: ListViewProps<T>;
  columns: ListColumns<T>;
  present: ListPresent;
  offered: readonly ListPresent[];
  surface: Surface | undefined;
  dock: ListDockPlaces;
}): ReactNode {
  const copy = useUiCopy();
  const look = useViewStyle();
  const density = useDensity();
  const { embedded = false, identity, search, pagination, selection, crumbs, items } = list;
  const views = viewControlsOf({ list, columns, present, offered, surface, copy });
  /* Embedded, the line is drawn only if it has something to OFFER: a count alone repeats
     what the rows (and the footer) already say. */
  const offers =
    !embedded ||
    identity?.title !== undefined ||
    search !== undefined ||
    views !== undefined ||
    actions !== undefined ||
    pagination !== undefined ||
    (selection?.count ?? 0) > 0;
  if (!offers) return undefined;

  /* A trail of ONE crumb that says the title — the module's root list — is the title said twice
     in the traditional bar: «Facturas» small on the search's row and «Facturas» as the heading
     below (UX-AUDIT §1, finding 3). The modern bar keeps it: there the crumb IS the heading. */
  const isTitleSaidTwice =
    look !== "modern" && crumbs?.length === 1 && crumbs[0]?.label === identity?.title;
  const hasTrail =
    !embedded &&
    crumbs !== undefined &&
    crumbs.length > 0 &&
    density !== "compact" &&
    !isTitleSaidTwice;
  return (
    <ListingBar
      surface={surface}
      look={look}
      inline={embedded ? true : undefined}
      count={embedded ? items.length : undefined}
      crumbs={
        hasTrail ? (
          <Breadcrumb
            crumbs={crumbs}
            size={look === "modern" ? "lg" : "md"}
            surface={surface}
          />
        ) : undefined
      }
      actions={actions ?? undefined}
      title={identity?.title}
      description={identity?.description}
      counters={countsBelow(list, look, density) ? undefined : identity?.counters}
      selection={
        selection === undefined || isSelectionFloating
          ? undefined
          : {
              count: selection.count,
              onClear: selection.clear,
              actions: selectionPill ?? selection.actions,
              matching: selection.matching,
            }
      }
      search={search ?? undefined}
      pagination={pagination ?? undefined}
      views={views}
    />
  );
}

/** Under the bar, in the order they are used: the quick filters (what I narrow by), then
 *  the counters and the metrics (what the set is made of). `undefined` without any. */
export function useListStats<T extends object>(list: ListViewProps<T>): ReactNode {
  const look = useViewStyle();
  const density = useDensity();
  const { filters, metrics, identity } = list;
  const counters = countsBelow(list, look, density) ? identity?.counters : undefined;
  const parts = [
    filters,
    counters === undefined ? undefined : (
      <Metrics>
        {counters.map((counter) => (
          <Metric
            key={counter.label}
            value={counter.value}
            label={counter.label}
            tone={counter.tone}
            onClick={counter.onClick}
            active={counter.onClick === undefined ? undefined : counter.active === true}
          />
        ))}
      </Metrics>
    ),
    metrics,
  ].filter((part) => part !== undefined && part !== null);
  if (parts.length < 2) return parts[0];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {parts.map((part, at) => (
        <Fragment key={at}>{part}</Fragment>
      ))}
    </div>
  );
}
