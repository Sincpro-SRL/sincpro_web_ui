import type { ListIdentity } from "@sincpro/web-ui/components/listing/ListingBar";
import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import type { ViewIcon } from "@sincpro/web-ui/components/listing/ViewSwitcher";
import { slot } from "@sincpro/web-ui/foundations/slots";
import type {
  ListBoard,
  ListCalendar,
  ListChart,
  ListCompare,
  ListCrumb,
  ListDock,
  ListGantt,
  ListMap,
  ListPivot,
  ListPlan,
  ListQueue,
  ListReport,
  ListReview,
  ListRows,
  ListSheet,
  ListTable,
  ListTiles,
  ListTimeline,
} from "@sincpro/web-ui/views/list/types";
import type { ReactNode } from "react";

/* The parts a `List` is written with. Each only says something: `readList` reads them and the
   list decides where each goes. A face is written against the records' type —
   `<List.Table<Invoice> … />` —: TypeScript does not link the list's generic with a child's. */

type NodeProps = { children?: ReactNode };

/* ---------------------------------------------------------------- *
 *  The bar's pieces
 * ---------------------------------------------------------------- */

/** The bar: everything that belongs to the SET and not to a row. Without it there is no
 *  band — which is what a list put inside a dialog wants. */
export const Bar = slot("bar", (_props: NodeProps): ReactNode => null);

/** Where I came from. It goes above the bar, and only when the bar is chrome. */
export const Crumbs = slot(
  "crumbs",
  (_props: { crumbs: readonly ListCrumb[] }): ReactNode => null,
);

/** What this list is called and how much it holds. */
export const Identity = slot("identity", (_props: ListIdentity): ReactNode => null);

/** The search field, already assembled: it is assembled by whoever holds the domain's
 *  declarations — the system does not know what a NIT is. */
export const Search = slot("search", (_props: NodeProps): ReactNode => null);

/** What STARTS something new. It stays visible when there is a selection. */
export const Actions = slot("actions", (_props: NodeProps): ReactNode => null);

/** The list's actions FLOATING, as data: what it starts, as a pill in the bar;
 *  what is done to the chosen rows, as a pill floating at the bottom. See `ListDock`. */
export const Dock = slot("dock", (_props: ListDock): ReactNode => null);

export const Pagination = slot("pagination", (_props: NodeProps): ReactNode => null);

/** The switcher's escape hatch: a selector of one's own. Almost never needed —
 *  the written faces already draw it. */
export const Views = slot("views", (_props: NodeProps): ReactNode => null);

/* ---------------------------------------------------------------- *
 *  Under the bar
 * ---------------------------------------------------------------- */

/** The metrics that also NARROW: «2 por confirmar». They go below the bar and
 *  above the rows, because they belong to the set and not to the frame. */
export const Metrics = slot("metrics", (_props: NodeProps): ReactNode => null);

/** The QUICK filters: the few cuts changed all day — a category, a state — always in sight
 *  under the bar instead of behind the search's panel. Usually a `Tags size="md"` with
 *  `selected` and `count`; under a finger they are the way a till or a shop narrows. */
export const Filters = slot("filters", (_props: NodeProps): ReactNode => null);

/* ---------------------------------------------------------------- *
 *  The faces
 * ---------------------------------------------------------------- */

export const Rows = slot("rows", <T>(_props: ListRows<T>): ReactNode => null);

export const Table = slot(
  "table",
  <T extends object>(_props: ListTable<T>): ReactNode => null,
);

export const Board = slot("board", <T>(_props: ListBoard<T>): ReactNode => null);

export const Tiles = slot("tiles", <T>(_props: ListTiles<T>): ReactNode => null);

/** The sheet. Without columns of its own, it comes from those `List.Table` declared — the one
 *  for RAW data does bring them, because there they come from the file and the code does not
 *  know which they are. */
export const Sheet = slot("sheet", <T>(_props: Partial<ListSheet<T>>): ReactNode => null);

export const Report = slot("report", (_props: ListReport): ReactNode => null);

export const Pivot = slot("pivot", <T>(_props: ListPivot<T>): ReactNode => null);

/** The pivot, drawn — Odoo's graph view (`ChartExplorer`). */
export const Chart = slot("chart", <T>(_props: ListChart<T>): ReactNode => null);

/** When each record happens, on a month, a week, a day or an agenda (`RecordCalendar`). */
export const Calendar = slot("calendar", <T>(_props: ListCalendar<T>): ReactNode => null);

/** Each record as a span on a timeline, with its dependencies (`RecordGantt`). */
export const Gantt = slot("gantt", <T>(_props: ListGantt<T>): ReactNode => null);

/** Records grouped in rows across time, N per row — a planning (`RecordTimeline`). */
export const Timeline = slot("timeline", <T>(_props: ListTimeline<T>): ReactNode => null);

/** Chosen records side by side (`RecordCompare`). */
export const Compare = slot(
  "compare",
  <T, Row = never>(_props: ListCompare<T, Row>): ReactNode => null,
);

/** Walk the list one record at a time, with the scan beside it (`RecordReview`). */
export const Review = slot("review", <T>(_props: ListReview<T>): ReactNode => null);

/** Records on a map. The application draws the face — usually `RecordMap` — so Leaflet
 *  stays optional: `List` never imports the drawing, and never loads the library. */
export const Map = slot("map", <T>(_props: ListMap<T>): ReactNode => null);

/** Records on a drawing of the place (`FloorPlan`). */
export const Plan = slot("plan", <T>(_props: ListPlan<T>): ReactNode => null);

/** Records waiting, categorized into lanes (`RecordQueue`). */
export const Queue = slot("queue", <T>(_props: ListQueue<T>): ReactNode => null);

export type ListPresentProps<T> = {
  /** Its own name — not one the package already draws. What `present` asks for. */
  id: string;
  /** Its name in the switcher: the button's `title` and accessible name. */
  label: string;
  icon: ViewIcon;
  /** It needs width — a grid of columns — so a narrow list (a phone, a panel) does not
   *  offer it. A gallery reflows, and stays. */
  wide?: boolean;
  children: (set: ListSet<T>) => ReactNode;
};

/** A presentation the application writes. See «A presentation of your own» in `List`. */
export const Present = slot("present", <T>(_props: ListPresentProps<T>): ReactNode => null);
