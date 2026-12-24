"use client";

import type { RecordCalendar as EagerCalendar } from "@sincpro/web-ui/components/calendar/RecordCalendar";
import type { RecordGantt as EagerGantt } from "@sincpro/web-ui/components/gantt/RecordGantt";
import { BoardColumns } from "@sincpro/web-ui/components/listing/BoardColumns";
import type { ChartExplorer as EagerChart } from "@sincpro/web-ui/components/listing/ChartExplorer";
import { useColumnControl, visibleColumns } from "@sincpro/web-ui/components/listing/columns";
import {
  ColumnsMenu,
  specsFromColumns,
} from "@sincpro/web-ui/components/listing/ColumnsMenu";
import { Listing } from "@sincpro/web-ui/components/listing/Listing";
import { ListingBar } from "@sincpro/web-ui/components/listing/ListingBar";
import { PivotExplorer } from "@sincpro/web-ui/components/listing/PivotExplorer";
import { RecordCard } from "@sincpro/web-ui/components/listing/RecordCard";
import { RecordCompare } from "@sincpro/web-ui/components/listing/RecordCompare";
import { RecordReview } from "@sincpro/web-ui/components/listing/RecordReview";
import {
  GroupHeader,
  GroupMore,
  Row,
  RowHeader,
} from "@sincpro/web-ui/components/listing/Row";
import type { BuiltInPresent } from "@sincpro/web-ui/components/listing/set";
import {
  type SortField,
  sortItems,
  SortMenu,
} from "@sincpro/web-ui/components/listing/SortMenu";
import {
  type ViewOption,
  ViewSwitcher,
} from "@sincpro/web-ui/components/listing/ViewSwitcher";
import { FloorPlan } from "@sincpro/web-ui/components/plan/FloorPlan";
import { RecordQueue } from "@sincpro/web-ui/components/queue/RecordQueue";
import { ActionDock, useDockHost } from "@sincpro/web-ui/components/record/ActionDock";
import { Breadcrumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import type { DockAction } from "@sincpro/web-ui/components/record/dock";
import { RecordTimeline } from "@sincpro/web-ui/components/timeline/RecordTimeline";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import {
  pathKey,
  type Pile,
  pileFoot,
  pileIsOpen,
  pilePage,
  pilesFoot,
  pilesOf,
} from "@sincpro/web-ui/foundations/grouping";
import { type Pivot, pivotFrom, pivotIsEmpty } from "@sincpro/web-ui/foundations/pivot";
import { bySurface, useSurface } from "@sincpro/web-ui/foundations/surface";
import { useViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty, Failed, Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { arrangeColumns } from "@sincpro/web-ui/primitives/table/columnLayout";
import { levelNameOf } from "@sincpro/web-ui/primitives/table/levels";
import { PilePager } from "@sincpro/web-ui/primitives/table/PilePager";
import { PivotTable } from "@sincpro/web-ui/primitives/table/PivotTable";
import { ReportTable } from "@sincpro/web-ui/primitives/table/ReportTable";
import { RowActionButtons } from "@sincpro/web-ui/primitives/table/RowActions";
import { Metric, Metrics } from "@sincpro/web-ui/primitives/value/Metric";
import { ProgressBar } from "@sincpro/web-ui/primitives/value/ProgressBar";
import { groupedColumnIds, WIDE_PRESENTS } from "@sincpro/web-ui/views/list/columns";
import {
  groupLevelsOf,
  pileSummaryOf,
  reportColumnsOf,
  reportRowsOf,
  sheetFromColumns,
  sheetRowsOf,
} from "@sincpro/web-ui/views/list/derive";
import {
  SheetPresentation,
  TablePresentation,
} from "@sincpro/web-ui/views/list/presentations";
import type { CardWays, ListSet, ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useNarrowList } from "@sincpro/web-ui/views/list/useNarrowList";
import { useReachBottom } from "@sincpro/web-ui/views/list/useReachBottom";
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
  X,
} from "lucide-react";
import {
  Fragment,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { createPortal } from "react-dom";

/* The calendar (FullCalendar) and the gantt (SVAR) are each about a third of a list's weight,
   and most lists never show either face. Each is its own chunk, fetched the first time its
   face is SHOWN. `lazy` erases the generic, so the eager signature is put back: the props
   are checked exactly as before. */
const RecordCalendar = lazy(() =>
  import("@sincpro/web-ui/components/calendar/RecordCalendar").then((module) => ({
    default: module.RecordCalendar,
  })),
) as unknown as typeof EagerCalendar;
const RecordGantt = lazy(() =>
  import("@sincpro/web-ui/components/gantt/RecordGantt").then((module) => ({
    default: module.RecordGantt,
  })),
) as unknown as typeof EagerGantt;
/* The chart (Recharts) is its own chunk too: a list that is never drawn as a chart never
   downloads it. */
const ChartExplorer = lazy(() =>
  import("@sincpro/web-ui/components/listing/ChartExplorer").then((module) => ({
    default: module.ChartExplorer,
  })),
) as unknown as typeof EagerChart;

/**
 * THE DRAWING of a list. **The door is `List`**, which is written as a tree and
 * translates the slots into this — here everything comes in as props because here
 * everything has already been decided: whoever composes does not choose between two ways of writing the same thing,
 * because this is not published.
 *
 * Context: `invoices.view.tsx` has 349 lines and about 120 of them are
 * re-assembling this: the bar, the search field, the grouping and the three
 * states. Ten views with their own copy are 1,200 lines that drift apart one at
 * a time, one per week — and it already happened: Facturas had a text
 * `<input>` while the modal explorer had facets, filters and grouping. The same
 * list, in two places, with two sets of capabilities.
 *
 * **Grouping, sorting and which columns are on screen belong to the SET;
 * rows, table and board are three PRESENTATIONS of the same set.** Until now
 * grouping only existed inside `DataTable`, so switching presentation lost
 * the grouping; the columns submenu existed only on FrameView, and every
 * column could hide. Odoo splits required vs optional — that split lives in
 * `useColumnControl`. Collapse lives in `useTreeControl`.
 *
 * The escape hatch is `children`: whatever the archetype did not foresee gets
 * drawn anyway, and its appearing there is the signal that the archetype is
 * missing something.
 */

const PRESENT_ICONS: readonly { id: BuiltInPresent; icon: LucideIcon }[] = [
  { id: "rows", icon: List },
  { id: "table", icon: Table2 },
  { id: "board", icon: SquareKanban },
  { id: "tiles", icon: LayoutGrid },
  { id: "sheet", icon: Sheet },
  /* The sigma and not a table icon: what sets a report apart from the other
     four is that it SUMS. */
  { id: "report", icon: Sigma },
  /* The grid: two axes, and what matters is inside. */
  { id: "pivot", icon: Grid3x3 },
  /* El mismo pivote, dibujado. */
  { id: "chart", icon: ChartColumnBig },
  { id: "calendar", icon: CalendarDays },
  { id: "gantt", icon: ChartGantt },
  { id: "timeline", icon: CalendarRange },
  { id: "compare", icon: Columns2 },
  { id: "review", icon: ScanSearch },
  { id: "map", icon: MapPin },
  { id: "plan", icon: LayoutDashboard },
  { id: "queue", icon: ListOrdered },
];

export function ListView<T extends object>({
  items,
  keyOf,
  identity,
  crumbs,
  embedded = false,
  surface: requestedSurface,
  metrics,
  filters,
  search,
  pagination,
  views,
  actions: written,
  dock,
  row,
  rowHeader,
  columns,
  visibleColumnIds,
  onVisibleColumnIdsChange,
  arrangeable,
  columnLayout,
  onColumnLayoutChange,
  card,
  tiles,
  boardStages,
  calendar,
  gantt,
  timeline,
  compare,
  review,
  plan,
  queue,
  sheet,
  report,
  pivot,
  chart,
  faces,
  present: requested = "rows",
  presents,
  onPresentChange,
  sort,
  onSortChange,
  sortable,
  totals = false,
  rowActions,
  detail,
  tree,
  onReorder,
  create,
  group,
  selection,
  onOpen,
  onPeek,
  openTargets,
  onOpenIn,
  rowClick = "peek",
  onChoose,
  state,
  filtered = false,
  empty,
  children,
}: ListViewProps<T>) {
  const hangs = tree !== undefined;
  const wide = useMemo(
    () => [
      /* Hanging from one another, the records stay a table at any width: as loose rows only the
         first level would be seen, and nothing would say there is more. */
      ...WIDE_PRESENTS.filter((id) => id !== "table" || !hangs),
      ...(faces ?? []).filter((f) => f.wide === true).map((f) => f.id),
    ],
    [faces, hangs],
  );
  const { frame, offered, present } = useNarrowList(presents, requested, wide);
  const face = faces?.find((one) => one.id === present);
  /* Embedded, the list sits on the record's paper: there is no dark band to inherit, and a
     navy switcher inside a white sheet would be a second chrome on the screen. */
  const surface = embedded ? undefined : requestedSurface;

  const density = useDensity();
  const viewStyle = useViewStyle();
  const copy = useUiCopy();
  const loading = state?.loading === true;
  const refreshing = state?.refreshing === true && !loading;
  const error = state?.error ?? null;

  const columnSpecs = useMemo(() => specsFromColumns(columns ?? [], false), [columns]);
  const columnControl = useColumnControl(columnSpecs, {
    ...(visibleColumnIds === undefined ? {} : { visibleIds: visibleColumnIds }),
    /* The name has to be the one `useColumnControl` reads. It said
       `onVisibleColumnIdsChange` —the name of the prop HERE— and the hook looks for
       `onVisibleIdsChange`, so it never entered controlled mode: the list
       silently ignored the columns it was given. */
    ...(onVisibleColumnIdsChange === undefined
      ? {}
      : { onVisibleIdsChange: onVisibleColumnIdsChange }),
    arrangeable,
    layout: columnLayout,
    onLayoutChange: onColumnLayoutChange,
  });
  const arrange = columnControl.arrange;
  /* Grouping by a hidden column would leave buckets whose criterion is not seen.
     With N levels there are N columns, and all are restored. It is the ONLY thing for which
     we need to know which column answers for a field: the table no longer groups
     by columns, it groups by levels. */
  const groupedIds = group === undefined ? [] : groupedColumnIds(group, columns);
  const tableIds = groupedIds.every((id) => columnControl.visibleIds.includes(id))
    ? columnControl.visibleIds
    : [
        ...columnControl.visibleIds,
        ...groupedIds.filter((id) => !columnControl.visibleIds.includes(id)),
      ];
  /* In the person's order, for the table AND the sheet built from the same columns. */
  const shownColumns =
    columns === undefined
      ? undefined
      : arrangeColumns(visibleColumns(columns, tableIds), columnControl.layout);

  const groupLevels = useMemo(() => groupLevelsOf(group, columns), [group, columns]);

  /* In the order the tree wrote them — the application's own among the package's. */
  const options = offered.flatMap((id): ViewOption[] => {
    const own = faces?.find((one) => one.id === id);
    if (own !== undefined)
      return [
        {
          id,
          label:
            own.label === "" && own.id in copy.present
              ? copy.present[own.id as BuiltInPresent]
              : own.label,
          icon: own.icon,
        },
      ];
    const builtIn = PRESENT_ICONS.find((option) => option.id === id);
    return builtIn === undefined
      ? []
      : [{ id, label: copy.present[builtIn.id], icon: builtIn.icon }];
  });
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

  const sheetFromDeclared = useMemo(() => sheetFromColumns(shownColumns), [shownColumns]);

  const sheetSpec = sheet ?? sheetFromDeclared;

  /* The columns menu applies in `table` and in the DERIVED sheet —both
     draw the columns the code declared—, and not in the raw-data sheet
     nor in the report: there the columns come from the file or are the
     periods, and there is none the code could offer to hide. */
  const columnsMenu =
    (present === "table" || (present === "sheet" && sheet === undefined)) &&
    (columnControl.hasOptional || arrange !== undefined) ? (
      <ColumnsMenu control={columnControl} surface={surface} />
    ) : null;
  /* SORTING. The control goes in the bar and not inside the table because the order
     belongs to the SET, like the levels and what is folded: switching
     presentation cannot lose it, and in rows, board and sheet there are no
     headers to click on.

     The only thing that is NOT sorted is a report whose rows the domain DECLARED: there
     the order is the report —«Total activos» has to come after the
     assets— and reordering it by amount destroys it.

     A report built from the buckets is sorted, because it is not a
     hierarchy someone wrote: it is this same set, counted. The rule
     looks at `report.rows` and not at the presentation, which was the coarse version of this and
     took the sorting away from a report that could have it. */
  const declaredReport = present === "report" && report?.rows !== undefined;
  /* The pivot is not sorted from the bar either, for its own reason: its
     rows are not the set's rows. Each axis is in the order of its
     keys, and sorting the records below does not sort the buckets above —
     offering it would be a control that moves and changes nothing. */
  const sortMenu =
    sortable === undefined ||
    sortable.length === 0 ||
    declaredReport ||
    present === "pivot" ||
    present === "chart" ? null : (
      <SortMenu
        fields={sortable as readonly SortField<never>[]}
        sort={sort ?? []}
        onSortChange={(next) => onSortChange?.(next)}
        surface={surface}
      />
    );
  const rightViews = views ?? switcher;
  const viewsSlot =
    columnsMenu === null && sortMenu === null && rightViews === undefined ? undefined : (
      <>
        {sortMenu}
        {columnsMenu}
        {rightViews}
      </>
    );

  /* THE DOCK: the list's actions and what is done to the chosen rows, from the same data.
     Where they go is the view style's: `traditional` draws them as the bar's buttons (the
     primary first and gold, «⋯» with the rest), and the chosen rows' in the bar in place of the
     search; `modern` floats ONE pill at the bottom of the screen, centred, as a record does —
     named by the list it acts on («Pedidos │ Importar · Exportar ▾ · Nueva cotización»), so one
     action is never a lone button in a ring —, and while rows are chosen, what is done to them
     instead («3 elegidas ✕ │ …»). `placement="bar"` keeps a modern list's actions in its header.

     A collection (`embedded`) is a field of the record, and the record owns the screen's ONE
     floating place (`DockHost`): its own actions stay on its line, and what is done to its
     chosen rows TAKES the record's place in the modern style — or goes to its line while the
     record is saying Save / Discard, which keeps the place. Without a record that floats
     (a dialog, the traditional style) it floats on its own, as a screen's list does. */
  const host = useDockHost();
  const modern = viewStyle === "modern";
  const dockAt = dock?.placement ?? (modern && !embedded ? "bottom" : "bar");
  const chosenAt = dock?.selectionPlacement ?? (modern ? "bottom" : "bar");
  const intoHost = embedded && host !== null && chosenAt === "bottom";
  const chosen = selection?.count ?? 0;
  const selectionDock =
    dock?.selection === undefined || selection === undefined || chosen === 0
      ? undefined
      : dock.selection;
  const floatsChosen =
    selectionDock !== undefined && chosenAt === "bottom" && !(intoHost && host.dirty);
  const taking = floatsChosen && intoHost;
  /* ONE gold per screen, and inside a record it is the record's: on its own line a collection
     draws its primary as the others. Taking the record's place, it is the only pill there is. */
  const quiet = (actions: readonly DockAction[]): readonly DockAction[] =>
    actions.map((one) => (one.primary === true ? { ...one, primary: false } : one));
  /* While rows are chosen, the gold is what is done to them: «Nuevo» is still there, quiet. */
  const choosingGold = selectionDock?.some((one) => one.primary === true) === true;
  const take = host?.take;
  useEffect(() => (taking ? take?.() : undefined), [taking, take]);
  const listPill =
    dock?.actions === undefined ? undefined : (
      <ActionDock
        placement={dockAt === "bottom" ? "bottom" : "inline"}
        actions={
          (embedded || choosingGold) && dockAt === "bar" ? quiet(dock.actions) : dock.actions
        }
        look={dock.look ?? (dockAt === "bottom" ? "chrome" : "bare")}
        visible={dock.visible}
        label={dock.label}
        lead={
          dockAt === "bottom" && identity?.title !== undefined ? (
            <DockName name={identity.title} />
          ) : undefined
        }
      />
    );
  const actions =
    dock?.actions === undefined ? written : dockAt === "bar" ? listPill : undefined;
  const chosenLead =
    selection === undefined ? null : (
      <DockCount count={chosen} onClear={selection.clear} matching={selection.matching} />
    );
  const chosenPill =
    selectionDock === undefined ? null : (
      <ActionDock
        /* Into the record's band it is only the pill: the band is the record's. */
        placement={floatsChosen && !taking ? "bottom" : "inline"}
        actions={embedded && !floatsChosen ? quiet(selectionDock) : selectionDock}
        /* Floating, the pill says how many and offers the rest; in the bar the bar does. */
        lead={floatsChosen ? chosenLead : undefined}
        look={dock?.look ?? (floatsChosen ? "chrome" : "bare")}
        visible={dock?.visible}
        label={dock?.selectionLabel ?? copy.selection.more}
      />
    );
  /* At the bottom there is ONE pill: the chosen rows' while some are chosen, else the list's. */
  /* Something floats on this list: it reaches the bottom of what scrolls it, so the pill has one
     place — the bottom of the screen — however few the rows (`useReachBottom`). */
  const reach = useReachBottom(
    frame,
    !embedded && (dockAt === "bottom" || chosenAt === "bottom"),
  );
  const floating = taking
    ? host?.target == null || chosenPill === null
      ? null
      : createPortal(chosenPill, host.target)
    : floatsChosen
      ? chosenPill
      : dockAt === "bottom"
        ? listPill
        : null;

  /* Embedded, the line is drawn only if it has something to OFFER: a count alone repeats
     what the rows (and the footer) already say. */
  const barHasControls =
    !embedded ||
    identity?.title !== undefined ||
    search !== undefined ||
    viewsSlot !== undefined ||
    actions !== undefined ||
    pagination !== undefined ||
    (selection?.count ?? 0) > 0;
  /* The chosen rows' pill floats: the bar keeps its search, and does not say the count. */
  const barSelection = floatsChosen ? undefined : selection;

  /* THE COUNTERS, in the modern style, are mini stats under the bar — with the metrics, where a
     list's numbers are read —, not words beside its trail, where they read as more crumbs. */
  const statsBelow =
    modern && !embedded && density === "comfortable" && identity?.counters !== undefined;
  const counterStats =
    !statsBelow || identity?.counters === undefined ? undefined : (
      <Metrics>
        {identity.counters.map((c) => (
          <Metric
            key={c.label}
            value={c.value}
            label={c.label}
            tone={c.tone}
            onClick={c.onClick}
            active={c.onClick === undefined ? undefined : c.active === true}
          />
        ))}
      </Metrics>
    );
  /* Under the bar, in the order they are used: the quick filters (what I narrow by), then
     the counters and the metrics (what the set is made of). */
  const statParts = [filters, counterStats, metrics].filter(
    (part): part is NonNullable<ReactNode> => part !== undefined && part !== null,
  );
  const stats =
    statParts.length === 0 ? undefined : statParts.length === 1 ? (
      statParts[0]
    ) : (
      <div className="flex min-w-0 flex-col gap-2">
        {statParts.map((part, at) => (
          <Fragment key={at}>{part}</Fragment>
        ))}
      </div>
    );

  /* A trail of ONE crumb that says the title — the module's root list — is the title said twice
     in the traditional bar: «Facturas» small on the search's row and «Facturas» as the heading
     below (UX-AUDIT §1, finding 3). The modern bar keeps it: there the crumb IS the heading. */
  const soleCrumbIsTitle =
    viewStyle !== "modern" && crumbs?.length === 1 && crumbs[0]?.label === identity?.title;

  const bar = !barHasControls ? undefined : (
    <ListingBar
      surface={surface}
      look={viewStyle}
      inline={embedded ? true : undefined}
      count={embedded ? items.length : undefined}
      crumbs={
        embedded ||
        crumbs === undefined ||
        crumbs.length === 0 ||
        density === "compact" ||
        soleCrumbIsTitle ? undefined : (
          <Breadcrumb
            crumbs={crumbs}
            size={viewStyle === "modern" ? "lg" : "md"}
            surface={surface}
          />
        )
      }
      actions={actions ?? undefined}
      title={identity?.title}
      description={identity?.description}
      counters={
        identity?.counters === undefined || statsBelow ? undefined : identity.counters
      }
      selection={
        barSelection === undefined
          ? undefined
          : {
              count: barSelection.count,
              onClear: barSelection.clear,
              ...(chosenPill !== null
                ? { actions: chosenPill }
                : barSelection.actions === undefined
                  ? {}
                  : { actions: barSelection.actions }),
              ...(barSelection.matching === undefined
                ? {}
                : { matching: barSelection.matching }),
            }
      }
      search={search ?? undefined}
      pagination={pagination ?? undefined}
      views={viewsSlot}
    />
  );

  /* The body of a row, a card: the look first unless the list says the page. */
  /* Choosing, the press chooses and the ways in (👁 ↗) are not offered: a chooser's row answers. */
  const choosing = onChoose !== undefined;
  const press = choosing
    ? onChoose
    : rowClick === "open"
      ? (onOpen ?? onPeek)
      : (onPeek ?? onOpen);

  /* A row's end: what its description draws, then what is done to it (`rowActions`) — the
     same actions the table offers, so switching to rows loses none. Not while choosing: then
     a press chooses, and nothing else is offered. */
  const trailOf = (item: T, drawn: ReactNode): ReactNode => {
    const offered = rowActions === undefined || choosing ? [] : rowActions(item);
    if (offered.length === 0) return drawn ?? undefined;
    return (
      <>
        {drawn}
        <RowActionButtons actions={offered} />
      </>
    );
  };

  const renderRow = (item: T) => {
    const d = row(item);
    const id = keyOf(item);
    return (
      <Row
        key={id}
        icon={d.icon}
        avatar={d.avatar}
        name={d.name}
        tags={d.tags ?? undefined}
        meta={d.meta}
        actions={trailOf(item, d.actions)}
        {...(choosing
          ? { onOpen: () => onChoose(item), openers: false }
          : {
              ...(onOpen === undefined ? {} : { onOpen: () => onOpen(item) }),
              ...(onPeek === undefined ? {} : { onPeek: () => onPeek(item) }),
            })}
        click={rowClick}
        selected={selection === undefined ? undefined : selection.has(id)}
        onSelectedChange={selection === undefined ? undefined : () => selection.toggle(id)}
      >
        {d.children}
      </Row>
    );
  };

  /* Sorting goes BEFORE grouping and not after, and it is not indifferent: grouping
     preserves the order of appearance within each bucket, so sorting
     first sorts the rows of each bucket. The other way round N
     buckets would have to be reordered and the order among them would be left to chance.

     The table sorts inside —it is TanStack— so there it is let through: sorting twice
     breaks nothing, but it is pointless work on every render. */
  const ordered = useMemo(
    () =>
      present === "table" || sortable === undefined
        ? items
        : sortItems(items, sortable, sort),
    [items, present, sortable, sort],
  );

  /**
   * The grid to draw: the one handed in folded, or the one built
   * with the rows in hand.
   *
   * It is the same decision `pilesOf` takes for the buckets, and for the same
   * reason: who folded is not this layer's business.
   */
  const pivotShown = useMemo<Pivot | undefined>(() => {
    if (pivot?.folded !== undefined) return pivot.folded;
    if (pivot?.spec === undefined) return undefined;
    return pivotFrom(ordered, pivot.spec);
  }, [pivot, ordered]);

  /**
   * Empty is having NOTHING to draw, and in the pivot that is not asked
   * by counting `items`: when the grid was folded by whoever keeps the data, the
   * screen's rows are buckets and the set may never have been
   * downloaded. Counting the records there is covering a whole grid with «todavía no
   * hay datos».
   */
  // A range without records must keep its navigation, or the user cannot go back.
  const navigable =
    (present === "calendar" && calendar?.onRangeChange !== undefined) ||
    (present === "timeline" && timeline?.onRangeChange !== undefined) ||
    (present === "map" && face !== undefined);
  const isEmpty =
    !navigable &&
    !loading &&
    error === null &&
    (present === "pivot" && pivotShown !== undefined
      ? pivotIsEmpty(pivotShown)
      : present === "chart" && chart?.folded !== undefined
        ? pivotIsEmpty(chart.folded)
        : /* Closed groups the server counted are not «nothing»: their rows are read when
             each opens, so there may be none in hand. */
          items.length === 0 && (group?.piles ?? []).length === 0) &&
    /* The first record of an empty list is written in the table, not under a sentence
       saying there is nothing. */
    !(present === "table" && create?.draft != null);

  /* The one line that makes a view groupable: the tree it was handed, or the
     one built with the rows in hand. */
  const piles = useMemo(() => pilesOf(ordered, group), [group, ordered]);
  const isOpen = useCallback((pile: Pile<T>) => pileIsOpen(pile, group), [group]);

  const sheetRows = useMemo(
    () => sheetRowsOf(piles, isOpen, columns, group),
    [piles, isOpen, columns, group],
  );

  /* The shape of a row of THIS list, so that the header reserves the
     same spacers. The first is looked at and not all: the icon and the actions
     are decided by the view for the whole list. */
  const first = items[0];
  const firstRow = first === undefined ? undefined : row(first);

  /* The same foot the table draws: «Ver 50 más de 49.950», or «Se muestran 500 de …». */
  function footOf(pile: Pile<T>) {
    const foot = pileFoot(pile, group?.onMore !== undefined);
    return foot === null ? null : (
      <GroupMore foot={foot} depth={pile.depth} onMore={() => group?.onMore?.(pile)} />
    );
  }

  /** The buckets, with their rows inside. It calls itself because the tree
   *  has N levels: a bucket draws its header and, inside, either the buckets
   *  below or the rows — never both. */
  /* What the server summed and wrote, else what the columns add up to — the table's numbers. */
  const withDetail = (detail: string | undefined) => (detail === undefined ? {} : { detail });

  /* After the last pile of a level that holds fewer than it counts: «Ver 50 grupos más». */
  function pilesFootOf(parent: Pile<T> | null, list: readonly Pile<T>[]) {
    const foot = pilesFoot(parent, list, group);
    return foot === null ? null : (
      <GroupMore
        foot={foot}
        of="piles"
        depth={parent === null ? 0 : parent.depth + 1}
        onMore={() => group?.onMorePiles?.(parent)}
      />
    );
  }

  function renderPiles(
    list: readonly Pile<T>[],
    nodes: (inside: readonly T[]) => ReactNode,
    parent: Pile<T> | null = null,
  ): ReactNode {
    const drawn = list.map((pile) => {
      const key = pathKey(pile.path);
      const open = isOpen(pile);
      return (
        <Fragment key={key}>
          <GroupHeader
            field={levelNameOf(pile.field, columns)}
            label={pile.label}
            count={pile.count}
            {...withDetail(pile.detail ?? pileSummaryOf(pile, columns, copy))}
            depth={pile.depth}
            open={open}
            onToggle={group?.onToggle === undefined ? undefined : () => group.onToggle?.(key)}
            choice={
              selection?.groups === undefined
                ? undefined
                : {
                    state: selection.groups.state(key),
                    toggle: () => selection.groups?.toggle(key),
                  }
            }
            {...(() => {
              /* Odoo's pager on the open pile's band, as the table draws it on its row. */
              const page = open ? pilePage(pile, group?.onPage) : null;
              return page === null ? {} : { pager: <PilePager page={page} /> };
            })()}
          />
          {!open
            ? null
            : pile.piles.length > 0
              ? renderPiles(pile.piles, nodes, pile)
              : nodes(pile.items)}
          {open ? footOf(pile) : null}
        </Fragment>
      );
    });
    return (
      <>
        {drawn}
        {pilesFootOf(parent, list)}
      </>
    );
  }

  const reportRows = useMemo(
    () => reportRowsOf(piles, columns, row, copy.report.total),
    [piles, columns, row, copy.report.total],
  );

  function wrapGroups(nodes: (inside: readonly T[]) => ReactNode) {
    if (piles === null) return nodes(ordered);
    return renderPiles(piles, nodes);
  }

  const waysOf = (item: T): CardWays => ({
    ...(press === undefined ? {} : { press: () => press(item) }),
    ...(onPeek === undefined || choosing ? {} : { peek: () => onPeek(item) }),
    ...(onOpen === undefined || choosing ? {} : { open: () => onOpen(item) }),
  });

  const renderCard = (item: T) => {
    if (card !== undefined) {
      return <Fragment key={keyOf(item)}>{card(item, waysOf(item))}</Fragment>;
    }
    const d = row(item);
    return (
      <RecordCard
        key={keyOf(item)}
        title={d.name}
        tags={d.tags ?? undefined}
        meta={d.meta}
        /* A card answers a click like a row does: a look first when there is one. */
        onOpen={press === undefined ? undefined : () => press(item)}
      />
    );
  };

  /* A tile is a card in its tile shape: the picture on top, pressed whole. Without a `card` of
     its own, it is told by the row — its name, its meta, its chips, its icon. */
  const renderTile = (item: T) => {
    if (tiles?.card !== undefined) {
      return <Fragment key={keyOf(item)}>{tiles.card(item, waysOf(item))}</Fragment>;
    }
    const d = row(item);
    return (
      <RecordCard
        key={keyOf(item)}
        layout="tile"
        title={d.name}
        tags={d.tags ?? undefined}
        meta={d.meta}
        media={d.icon === undefined ? undefined : { icon: d.icon }}
        onOpen={press === undefined ? undefined : () => press(item)}
      />
    );
  };
  const TILE_GRID = {
    sm: "grid-cols-(--grid-tiles-sm)",
    md: "grid-cols-(--grid-tiles-md)",
    lg: "grid-cols-(--grid-tiles-lg)",
  } as const;

  /* One hand-off for every face that draws from the set: a `List.Present`, compare, review,
     `List.Map` and the floor plan. The same click, peek, open and selection rules. */
  const set: ListSet<T> = {
    items: ordered,
    keyOf,
    piles,
    isOpen,
    ...(group?.onToggle === undefined
      ? {}
      : { toggle: (pile: Pile<T>) => group.onToggle?.(pathKey(pile.path)) }),
    page: group?.onPage,
    ...(group?.onMore === undefined ? {} : { more: group.onMore }),
    ...(group === undefined ||
    (group.pilesCount === undefined && group.onMorePiles === undefined)
      ? {}
      : {
          pilesPaging: {
            ...(group.pilesCount === undefined ? {} : { pilesCount: group.pilesCount }),
            ...(group.morePiles === undefined ? {} : { morePiles: group.morePiles }),
            ...(group.onMorePiles === undefined ? {} : { onMorePiles: group.onMorePiles }),
          },
        }),
    ...(selection === undefined
      ? {}
      : {
          selection: { count: selection.count, has: selection.has, toggle: selection.toggle },
        }),
    ...(press === undefined ? {} : { press }),
    ...(onPeek === undefined || choosing ? {} : { peek: onPeek }),
    ...(onOpen === undefined || choosing ? {} : { open: onOpen }),
  };

  const body =
    face !== undefined ? (
      face.render(set)
    ) : present === "compare" && compare !== undefined ? (
      <RecordCompare<T> {...compare} set={set} />
    ) : present === "review" && review !== undefined ? (
      <RecordReview<T> {...review} set={set} />
    ) : present === "plan" && plan !== undefined ? (
      <FloorPlan<T> {...plan} set={set} />
    ) : present === "queue" && queue !== undefined ? (
      <RecordQueue<T> {...queue} set={set} />
    ) : present === "table" && shownColumns !== undefined ? (
      /* The table receives EVERYTHING that belongs to the set: see `TablePresentation`. */
      <TablePresentation
        items={items}
        columns={shownColumns}
        columnLayout={columnControl.layout}
        onColumnLayoutChange={arrange?.onLayoutChange}
        keyOf={keyOf}
        levels={groupLevels}
        sort={sort}
        onSortChange={onSortChange}
        group={group}
        selection={selection}
        totals={totals}
        rowActions={rowActions}
        onReorder={onReorder === undefined || choosing ? undefined : onReorder}
        detail={detail}
        /* The first column as DECLARED: `shownColumns` come in the person's order. */
        tree={
          tree === undefined
            ? undefined
            : { ...tree, column: tree.column ?? columns?.[0]?.id }
        }
        create={create}
        onPeek={onPeek === undefined || choosing ? undefined : onPeek}
        onOpen={onOpen === undefined || choosing ? undefined : onOpen}
        openTargets={
          openTargets === undefined || onOpenIn === undefined || choosing
            ? undefined
            : openTargets
        }
        onOpenIn={
          openTargets === undefined || onOpenIn === undefined || choosing
            ? undefined
            : onOpenIn
        }
        onChoose={choosing ? onChoose : undefined}
        rowClick={rowClick}
      />
    ) : present === "sheet" && sheetSpec !== undefined ? (
      /* The sheet receives the set by INDEX and not an already built matrix: see `SheetPresentation`. */
      <SheetPresentation
        spec={sheetSpec}
        entries={sheetRows}
        ordered={ordered}
        group={group}
      />
    ) : present === "report" && report !== undefined ? (
      /* The report declared by the domain is not SORTED from the bar: the
         order IS the report, and sorting a balance by amount leaves «Total
         Activos» in the middle. But it is GROUPED when the lines do not come
         declared: there the report is this set counted by the levels that
         are set. */
      <ReportTable
        /* Built from the piles, the numbers are the list's columns' — and so is how they
           are written. Declared by the domain, the columns are the domain's. */
        columns={
          report.rows === undefined
            ? reportColumnsOf(report.columns, columns)
            : report.columns
        }
        rows={report.rows ?? reportRows}
        defaultOpen={report.defaultOpen}
        onCell={report.onCell}
        height={report.height}
      />
    ) : present === "pivot" && pivot?.spec !== undefined && pivot.fields !== undefined ? (
      /* Explored: the person moves the axes. Its rows follow the search bar's grouping. */
      <div className="p-3">
        <PivotExplorer
          items={ordered}
          of={pivot.spec.of}
          fields={pivot.fields}
          measures={pivot.spec.measures}
          defaultMeasures={pivot.defaultMeasures}
          rows={(group?.levels.length ?? 0) > 0 ? group!.levels : undefined}
          defaultRows={pivot.spec.rows}
          defaultColumns={pivot.spec.columns}
          onCell={pivot.onCell}
          height={pivot.height}
        />
      </div>
    ) : present === "pivot" && pivotShown !== undefined ? (
      /* The pivot receives the grid and nothing else: there is no selection to pass it
         —a checkbox per bucket would choose things that are not records—, no
         order —each axis comes in the order of its keys— and no columns
         menu, because the columns are an axis and not a list of fields that
         can be hidden one by one. */
      <PivotTable pivot={pivotShown} onCell={pivot?.onCell} height={pivot?.height} />
    ) : present === "chart" &&
      chart !== undefined &&
      (chart.folded !== undefined || chart.spec !== undefined) ? (
      /* Odoo's graph view. Its levels follow the search bar's grouping, like the pivot's
         rows: the first along the axis, the rest as series. */
      <div className="p-3">
        <Suspense fallback={<Skeleton label={copy.failed.loading} />}>
          <ChartExplorer<T>
            folded={chart.folded}
            {...(chart.spec === undefined
              ? {}
              : {
                  items: ordered,
                  of: chart.spec.of,
                  measures: chart.spec.measures,
                  defaultCategories: chart.spec.rows,
                  defaultSeries: chart.spec.columns,
                  ...(chart.spec.labelOf === undefined
                    ? {}
                    : { labelOf: chart.spec.labelOf }),
                })}
            fields={chart.fields}
            defaultMeasure={chart.defaultMeasure}
            defaultKind={chart.kind}
            defaultMeasures={chart.defaultMeasures}
            defaultStacked={chart.stacked}
            defaultCumulative={chart.cumulative}
            defaultOrder={chart.order}
            compare={chart.compare}
            levels={(group?.levels.length ?? 0) > 0 ? group!.levels : undefined}
            onPoint={chart.onPoint}
            height={chart.height}
            fileName={chart.fileName}
            label={identity?.title}
          />
        </Suspense>
      </div>
    ) : present === "calendar" && calendar !== undefined ? (
      <div className="p-3">
        <Suspense fallback={<Skeleton label={copy.failed.loading} />}>
          <RecordCalendar {...calendar} items={ordered} keyOf={keyOf} onOpen={press} />
        </Suspense>
      </div>
    ) : present === "gantt" && gantt !== undefined ? (
      <div className="p-3">
        <Suspense fallback={<Skeleton label={copy.failed.loading} />}>
          <RecordGantt {...gantt} items={ordered} keyOf={keyOf} onOpen={press} />
        </Suspense>
      </div>
    ) : present === "timeline" && timeline !== undefined ? (
      <div className="p-3">
        <RecordTimeline {...timeline} items={ordered} keyOf={keyOf} onOpen={press} />
      </div>
    ) : present === "tiles" ? (
      <div className="flex flex-col">
        {wrapGroups((inside) => (
          <div
            data-ui="list.tiles"
            className={`grid gap-3 p-3 ${TILE_GRID[tiles?.size ?? "md"]}`}
          >
            {inside.map(renderTile)}
          </div>
        ))}
      </div>
    ) : present === "board" && boardStages !== undefined ? (
      <BoardColumns items={ordered} keyOf={keyOf} stages={boardStages} card={renderCard} />
    ) : present === "board" ? (
      <div className="flex flex-col">
        {wrapGroups((inside) => (
          <div className="grid gap-3 p-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {inside.map(renderCard)}
          </div>
        ))}
      </div>
    ) : (
      /* The header goes BEFORE the buckets and not inside each one:
         it labels the row, and the row is the same in all five buckets. */
      <>
        {rowHeader === undefined || items.length === 0 ? null : (
          <RowHeader
            name={rowHeader.name}
            meta={rowHeader.meta}
            tags={rowHeader.tags}
            withSelection={selection !== undefined}
            /* The spacers are asked about the FIRST row: the icon and the
               actions belong to the whole list, not to a row — if the first has
               no icon, none has. */
            withIcon={firstRow?.icon !== undefined}
            withAvatar={firstRow?.avatar !== undefined}
            trail={{
              actions: first === undefined ? undefined : trailOf(first, firstRow?.actions),
              peek: onPeek !== undefined && !choosing,
              open: onOpen !== undefined && !choosing,
            }}
          />
        )}
        {wrapGroups((inside) => inside.map(renderRow))}
      </>
    );

  return (
    /* The list is its own container (`@container`: the presentations adapt to the width
       the LIST has, not the window) and fills the space it is given. Before, every page
       wrapped it in a `div` to get both. */
    <div
      ref={frame}
      aria-busy={refreshing || loading}
      style={reach === undefined ? undefined : { minHeight: reach }}
      className="@container flex min-w-0 flex-1 flex-col bg-surface"
    >
      <Listing
        bar={bar}
        /* The bar stays on top: with 187 rows, scrolling to see the last one
           left you without search, without pager and without the switcher.
           Embedded it does NOT: the record has its own sticky parts (its rail, its tabs),
           and a second band stuck under them — or carried up into the frame's header slot,
           which is what a sticky list bar does under a sidebar — would cover the record
           for a collection of a dozen rows. */
        sticky={!embedded}
        surface={surface}
        metrics={stats === undefined ? undefined : <div className="px-3.5">{stats}</div>}
      >
        {/* It waits in the shape of what is coming: cards for a grid, lanes for a board, columns
            for a table — rows for the rest. */}
        {loading ? (
          <Skeleton
            label={copy.failed.loading}
            shape={
              present === "tiles"
                ? "tiles"
                : present === "board"
                  ? "board"
                  : present === "table" || present === "sheet"
                    ? "table"
                    : "rows"
            }
          />
        ) : null}

        {/* EMPTY. What is declared wins —«importá tus facturas» knows what can be done— and
            if nothing was declared something is said anyway: a blank panel, with no
            rows and no explanation, does not say whether there is nothing or the cut
            ate everything. */}
        {isEmpty ? (
          filtered ? (
            <Empty
              {...empty?.whenFiltered}
              sentence={empty?.whenFiltered?.sentence ?? copy.list.emptyFiltered}
            />
          ) : (
            <Empty
              action={empty?.action}
              title={empty?.title}
              icon={empty?.icon}
              illustration={empty?.illustration}
              sentence={empty?.sentence ?? copy.list.empty}
            />
          )
        ) : null}

        {/* ALWAYS wrapped, refreshing or not: a wrapper that came and went with the state
            would remount the body on every question — the rows, an open editor, the focus. */}
        <div className="relative min-w-0">
          {refreshing ? (
            /* Over the top edge of the rows, not above them: the rows do not move. */
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
              <ProgressBar label={copy.list.refreshing} width="w-full" />
            </div>
          ) : null}
          {loading || isEmpty ? null : body}
        </div>
      </Listing>

      {error === null ? null : (
        <div className="px-3 pt-(--spacing-block)">
          <Failed
            heading={copy.failed.list}
            sentence={error}
            action={
              state?.onRetry === undefined ? undefined : (
                <Button role="secondary" size="sm" onClick={state.onRetry}>
                  {copy.failed.retry}
                </Button>
              )
            }
          />
        </div>
      )}

      {floating}
      {children}
    </div>
  );
}

/** The list's name at the start of its floating pill: what its actions act on. The same chip as
 *  the chosen rows' «3 elegidas ✕», so the pill reads the same way whichever it holds. */
function DockName({ name }: { name: string }) {
  const sup = useSurface();
  return (
    <span
      className={`inline-flex h-(--size-control-md) max-w-(--container-crumb) items-center rounded-pill px-3 text-meta font-medium ${bySurface(
        sup,
        "bg-ink/8 text-ink",
        "bg-chrome-ink/14 text-chrome-ink",
      )}`}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}

/** «3 elegidas ✕» at the start of the chosen rows' pill, on the pill's band — and «Elegir los
 *  187 que coinciden» while only the page is chosen. */
function DockCount({
  count,
  onClear,
  matching,
}: {
  count: number;
  onClear: () => void;
  matching?: { total: number; onSelect: () => void };
}) {
  const copy = useUiCopy();
  const sup = useSurface();
  return (
    <>
      <span
        className={`inline-flex h-(--size-control-md) items-center gap-1.5 rounded-pill pr-1 pl-3 text-meta font-medium ${bySurface(
          sup,
          "bg-ink/8 text-ink",
          "bg-chrome-ink/14 text-chrome-ink",
        )}`}
      >
        <span className="tabular-nums">{count.toLocaleString(copy.locale)}</span>
        {count === 1 ? copy.selection.chosenOne : copy.selection.chosen}
        <button
          type="button"
          onClick={onClear}
          aria-label={copy.selection.clear}
          title={copy.selection.clear}
          className={`inline-flex size-6 items-center justify-center rounded-pill transition-colors duration-(--duration-instant) ${bySurface(
            sup,
            "hover:bg-ink/10",
            "hover:bg-chrome-ink/20",
          )}`}
        >
          <X className="size-3.5" strokeWidth={2.5} aria-hidden />
        </button>
      </span>
      {matching === undefined || matching.total <= count ? null : (
        <button
          type="button"
          onClick={matching.onSelect}
          className={`rounded-pill px-2 text-meta font-medium underline-offset-4 hover:underline ${bySurface(
            sup,
            "text-primary",
            "text-chrome-link",
          )}`}
        >
          {fillCopy(copy.selection.allMatching, {
            count: matching.total.toLocaleString(copy.locale),
          })}
        </button>
      )}
    </>
  );
}
