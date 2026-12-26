import type { BoardStages } from "@sincpro/web-ui/components/listing/BoardColumns";
import type { ListIdentity } from "@sincpro/web-ui/components/listing/ListingBar";
import type { BuiltInPresent } from "@sincpro/web-ui/components/listing/set";
import type { SortField } from "@sincpro/web-ui/components/listing/SortMenu";
import type { ViewIcon } from "@sincpro/web-ui/components/listing/ViewSwitcher";
import {
  flatten,
  loose,
  pick,
  propsOf,
  slot,
  slotOf,
} from "@sincpro/web-ui/foundations/slots";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import type { ColumnLayout } from "@sincpro/web-ui/primitives/table/columnLayout";
import type { DataColumn, DataTableCreate } from "@sincpro/web-ui/primitives/table/DataTable";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import type { SortState } from "@sincpro/web-ui/primitives/table/sorting";
import type { TableTree } from "@sincpro/web-ui/primitives/table/treeRows";
import { ListView } from "@sincpro/web-ui/views/list/ListView";
import type {
  CardWays,
  ListCalendar,
  ListChart,
  ListCompare,
  ListCrumb,
  ListDock,
  ListEmpty,
  ListFace,
  ListGantt,
  ListGroup,
  ListMap,
  ListPivot,
  ListPlan,
  ListPresent,
  ListQueue,
  ListReport,
  ListReview,
  ListSet,
  ListSheet,
  ListTimeline,
  RowOf,
} from "@sincpro/web-ui/views/list/types";
import { MapPin } from "lucide-react";
import type { ReactNode } from "react";

/**
 * ARCHETYPE 1 — N things, written as a TREE.
 *
 * Context: a list has the same kind of optional shape as a record —
 * is there a search? is there a pager? can this be seen as a table?— and a list
 * of props answers it with `pagination={undefined}` and with a SECOND prop that
 * declares which faces are offered. The two can contradict each other: asking for the table
 * without columns is offering a view that cannot be drawn, and nobody complains.
 *
 *     <List items={invoices} keyOf={(i) => i.id} group={grouping}>
 *       <List.Bar>
 *         <List.Crumbs crumbs={[…]} />
 *         <List.Identity title="Facturas" counters={[…]} />
 *         <List.Search>{searchBar}</List.Search>
 *         <List.Actions>…</List.Actions>
 *         <List.Pagination>{pagination}</List.Pagination>
 *       </List.Bar>
 *
 *       <List.Rows row={row} header={{ name: "número" }} />
 *       <List.Table columns={columns} totals />
 *       <List.Pivot spec={salesBySeller} />
 *     </List>
 *
 * ── The faces there are, are the ones WRITTEN ───────────────────────
 *
 * The switcher offers the presentations that appear in the tree, in the order
 * they were written. There is no separate list declaring which they are, because
 * that list is the one that gets out of sync: **if there is no `<List.Table>`, there is no
 * table**, and one that cannot be drawn cannot be asked for.
 *
 * ── The face says WHAT the list is OF ───────────────────────────────
 *
 *     <List.Table<Invoice> columns={…} />
 *
 * A slot cannot inherit the parent's type —TypeScript does not link `<List>`'s
 * generic with a child's— so the face declares it, once, and everything
 * inside is inferred: `columns` is typed against `Invoice` and `row` receives
 * an `Invoice`. It is one annotation per face and it is the only one needed.
 *
 * ── What did NOT become a tree ──────────────────────────────────────
 *
 * `items`, `keyOf`, `group`, `selection`, `sort`, `state`: they are states of the
 * SET and not regions of the screen. Leaving them out changes the shape of
 * nothing — it is the same rule by which `identity` and `dirty` remain props
 * on `Record`.
 *
 * ── A list INSIDE a record: `embedded` ──────────────────────────────
 *
 *     <Record.Page id="items" label="journal items">
 *       <List items={…} keyOf={…} embedded sortable={…} present={…}>
 *         <List.Bar>
 *           <List.Search><SearchField … /></List.Search>
 *         </List.Bar>
 *         <List.Table columns={…} totals />
 *         <List.Rows row={…} />
 *         <List.Sheet />
 *       </List>
 *     </Record.Page>
 *
 * A one2many or many2many shown as a collection is the SAME set as a module's main list —
 * it searches, sorts, chooses columns, selects and switches presentation the same way, so
 * it is the same `List` and not a smaller sibling that would drift. What changes is WHERE
 * it sits, and only the composer knows that (the same reason `Listing`'s `sticky` is
 * opt-in), so it is a prop and not a guess:
 *
 *   - Guessed from «no `List.Identity`», a full-page list that happens to have only a
 *     search would lose its sticky bar; guessed from being inside `Record`, a view would
 *     have to know another view. Neither is a fact this file can see.
 *   - Not a slot: it is not a region of the screen, it is how all of them are laid out —
 *     the rule above for `items`, `sort` and `state`.
 *
 * Embedded, the bar is ONE line (search filling, count, sort · columns · switcher,
 * actions) that does not stick and does not move into the frame's header slot — the
 * record already has its own sticky parts. Identity and crumbs are not drawn: the
 * record's tab and crumbs already say them. The reasoning for the line is in
 * `ListingBar`'s header.
 *
 * ── A presentation of your own: `List.Present` ──────────────────────
 *
 *     <List.Present<Store> id="gallery" label="Galería" icon={Images}>
 *       {(set) => <StoreGallery stores={set.items} pick={set.press} />}
 *     </List.Present>
 *
 * The package draws the faces written as slots. An application that needs another — a
 * gallery, a face of its own — writes `List.Present` in the tree like the others, takes
 * its place in the switcher in the order it was written, and draws from the SAME set
 * (`ListSet`): sorted by the bar, split by the search's grouping, with the selection and
 * the rule of what a press does. What it draws is its own — the list only hands it the set.
 */

type SlotName =
  | "bar"
  | "crumbs"
  | "identity"
  | "search"
  | "actions"
  | "dock"
  | "pagination"
  | "views"
  | "metrics"
  | "filters"
  | "rows"
  | "table"
  | "board"
  | "tiles"
  | "sheet"
  | "report"
  | "pivot"
  | "chart"
  | "calendar"
  | "gantt"
  | "timeline"
  | "compare"
  | "review"
  | "map"
  | "plan"
  | "queue"
  | "present";

/* ---------------------------------------------------------------- *
 *  The bar's pieces
 * ---------------------------------------------------------------- */

type BarProps = { children?: ReactNode };
type CrumbsProps = { crumbs: readonly ListCrumb[] };
type NodeProps = { children?: ReactNode };

/** The bar: everything that belongs to the SET and not to a row. Without it there is no
 *  band — which is what a list put inside a dialog wants. */
const Bar = slot("bar", (_props: BarProps): ReactNode => null);

/** Where I came from. It goes above the bar, and only when the bar is chrome. */
const Crumbs = slot("crumbs", (_props: CrumbsProps): ReactNode => null);

/** What this list is called and how much it holds. */
const Identity = slot("identity", (_props: ListIdentity): ReactNode => null);

/** The search field, already assembled: it is assembled by whoever holds the domain's
 *  declarations — the system does not know what a NIT is. */
const Search = slot("search", (_props: NodeProps): ReactNode => null);

/** What STARTS something new. It stays visible when there is a selection. */
const Actions = slot("actions", (_props: NodeProps): ReactNode => null);
/** The list's actions FLOATING, as data: what it starts, as a pill in the bar;
 *  what is done to the chosen rows, as a pill floating at the bottom. See `ListDock`. */
const Dock = slot("dock", (_props: ListDock): ReactNode => null);

const Pagination = slot("pagination", (_props: NodeProps): ReactNode => null);

/** The switcher's escape hatch: a selector of one's own. Almost never needed —
 *  the written faces already draw it. */
const Views = slot("views", (_props: NodeProps): ReactNode => null);

/** The metrics that also NARROW: «2 por confirmar». They go below the bar and
 *  above the rows, because they belong to the set and not to the frame. */
const Metrics = slot("metrics", (_props: NodeProps): ReactNode => null);

/** The QUICK filters: the few cuts changed all day — a category, a state — always in sight
 *  under the bar instead of behind the search's panel. Usually a `Tags size="md"` with
 *  `selected` and `count`; under a finger they are the way a till or a shop narrows. */
const Filters = slot("filters", (_props: NodeProps): ReactNode => null);

/* ---------------------------------------------------------------- *
 *  Las caras
 * ---------------------------------------------------------------- */

type RowsProps<T> = {
  row: (item: T) => RowOf;
  /**
   * The labels of a row's zones, above all of them. Without this there is no
   * header: a list of five files with the name and nothing else does not
   * need it.
   *
   * They are not columns. A row has a name, ONE already formatted `meta` string
   * and a column of chips: that is what is labelled.
   */
  header?: { name: string; meta?: string; tags?: string };
  /** What is done to ONE row without entering it, for a list without a table. With a
   *  `List.Table` that declares its own, those are the set's: the rows draw them too. */
  rowActions?: ((item: T) => readonly RowAction[]) | undefined;
};

type TableProps<T extends object> = {
  columns: readonly DataColumn<T>[];
  /** EXACTLY which ones are on screen, when the screen decides it. Required ones stay even if
   *  omitted. What each person hides or brings is in `columnLayout`. */
  visibleColumnIds?: readonly string[];
  onVisibleColumnIdsChange?: (ids: readonly string[]) => void;
  /** The person makes the columns theirs: their order and which ones stay at the left, in the
   *  columns panel; their widths, dragging the edge of a header. The list remembers it while it
   *  is mounted; with `onColumnLayoutChange` the application keeps it — with the saved view —
   *  and gives it back in `columnLayout`, which alone is an arrangement nobody changes. `false`
   *  with `onColumnLayoutChange`: only which ones are on screen. */
  arrangeable?: boolean;
  columnLayout?: ColumnLayout;
  onColumnLayoutChange?: (next: ColumnLayout) => void;
  /** The footer with the aggregates of the columns that declared one. */
  totals?: boolean;
  /** What is done to ONE row without entering it — in the table AND in the rows, which draw
   *  the same ones. They are drawn hidden and appear on the row being pointed at (always on
   *  touch). */
  rowActions?: (item: T) => readonly RowAction[];
  /** Write a new record as one more row of the table (Odoo's editable
   *  list). See `DataTable`'s header. */
  create?: DataTableCreate<T>;
  /** The records are in an order a person sets by hand (a `sequence`): a grip at the start of
   *  each row of the table drags it, Alt + ↑ / ↓ moves it. `before` is the row it lands in
   *  front of, `null` the end. Off while grouped or sorted by a column, and in the phone's
   *  rows — see `DataTable`'s `onReorder`. */
  onReorder?: (id: string, before: string | null) => void;
  /** What a row holds, opened under it by an arrow — an invoice's lines. `null` = no arrow.
   *  Mounted when the row opens: see `DataTable`'s `detail`. Of the table only. */
  detail?: (item: T) => ReactNode;
  /** The records hang from one another — a chart of accounts, the parts of an assembly —: the
   *  list's `items` are the first level and the table opens each one in place, with the same
   *  columns. On a phone it stays a table: read as loose rows, a tree is not one. See
   *  `DataTable`'s `tree`. */
  tree?: TableTree<T>;
};

/** The board. Without `card`, the card comes from what `List.Rows` already says: the
 *  name, the `meta` and the chips. Writing it anyway is declaring that THIS list
 *  can be seen as a board. */
type BoardProps<T> = {
  /** `ways` carries the list's rule of what a press does — call `ways.press` from the card. */
  card?: (item: T, ways: CardWays) => ReactNode;
  /** One column per stage, with drag (and Alt + ← / →) to move a card between them. */
  stages?: BoardStages<T>;
};

/** The TILES: a grid of `RecordCard layout="tile"` — a till's products, a shop's items.
 *  Without `card`, the tile comes from what `List.Rows` says (name, meta, chips). */
type TilesProps<T> = {
  /** `ways` carries the list's rule of what a press does — call `ways.press` from the tile. */
  card?: (item: T, ways: CardWays) => ReactNode;
  /** How wide a tile gets at least — `sm` a dense back office, `md` a till, `lg` a shop's
   *  storefront. The grid fits as many as the width takes. */
  size?: "sm" | "md" | "lg";
};

/** The sheet. Without columns of its own, it comes from those `List.Table` declared — the
 *  one for RAW data does bring them, because there they come from the file and the code does not know
 *  which they are. */
type SheetProps<T> = Partial<ListSheet<T>>;

const Rows = slot("rows", (_props: RowsProps<never>): ReactNode => null) as <T>(
  props: RowsProps<T>,
) => ReactNode;

/* Through `unknown`: `create` both receives and hands back a `T` (`onChange`, `draft`),
   so `TableProps` is invariant in `T` and `TableProps<never>` no longer narrows to it. The
   slot only carries the props; `List` reads them back typed against the list's `T`. */
const TableSlot = slot(
  "table",
  (_props: TableProps<never>): ReactNode => null,
) as unknown as <T extends object>(props: TableProps<T>) => ReactNode;

const Tiles = slot("tiles", (_props: TilesProps<never>): ReactNode => null) as <T>(
  props: TilesProps<T>,
) => ReactNode;

const Board = slot("board", (_props: BoardProps<never>): ReactNode => null) as <T>(
  props: BoardProps<T>,
) => ReactNode;

const SheetSlot = slot("sheet", (_props: SheetProps<never>): ReactNode => null) as <T>(
  props: SheetProps<T>,
) => ReactNode;

const Report = slot("report", (_props: ListReport): ReactNode => null);

const Pivot = slot("pivot", (_props: ListPivot<never>): ReactNode => null) as <T>(
  props: ListPivot<T>,
) => ReactNode;

/** The pivot, drawn — Odoo's graph view (`ChartExplorer`). `unknown` in between: the
 *  comparison's records make the props invariant in `T`, and the slot never reads them. */
const ChartSlot = slot("chart", (_props: ListChart<never>): ReactNode => null) as unknown as <
  T,
>(
  props: ListChart<T>,
) => ReactNode;

/* The order in which they are OFFERED when written another way. The switcher
   respects the tree's order; this only names which presentation each slot
   corresponds to. */
const PRESENT_OF: Readonly<Record<string, BuiltInPresent>> = {
  rows: "rows",
  table: "table",
  board: "board",
  tiles: "tiles",
  sheet: "sheet",
  report: "report",
  pivot: "pivot",
  chart: "chart",
  calendar: "calendar",
  gantt: "gantt",
  timeline: "timeline",
  compare: "compare",
  review: "review",
  map: "map",
  plan: "plan",
  queue: "queue",
};

const FACES: readonly SlotName[] = [
  "rows",
  "table",
  "board",
  "tiles",
  "sheet",
  "report",
  "pivot",
  "chart",
  "calendar",
  "gantt",
  "timeline",
  "compare",
  "review",
  "map",
  "plan",
  "queue",
];

/** Records grouped in rows across time, N per row — a planning (`RecordTimeline`). */
const TimelineSlot = slot("timeline", (_props: ListTimeline<never>): ReactNode => null) as <
  T,
>(
  props: ListTimeline<T>,
) => ReactNode;

/** When each record happens, on a month, a week, a day or an agenda (`RecordCalendar`). */
const CalendarSlot = slot("calendar", (_props: ListCalendar<never>): ReactNode => null) as <
  T,
>(
  props: ListCalendar<T>,
) => ReactNode;

/** Each record as a span on a timeline, with its dependencies (`RecordGantt`). */
const GanttSlot = slot("gantt", (_props: ListGantt<never>): ReactNode => null) as <T>(
  props: ListGantt<T>,
) => ReactNode;

/** Chosen records side by side (`RecordCompare`). */
const CompareSlot = slot(
  "compare",
  (_props: ListCompare<never>): ReactNode => null,
) as unknown as <T, R = never>(props: ListCompare<T, R>) => ReactNode;

/** Walk the list one record at a time, with the scan beside it (`RecordReview`). */
const ReviewSlot = slot("review", (_props: ListReview<never>): ReactNode => null) as <T>(
  props: ListReview<T>,
) => ReactNode;

/** Records on a map. The application draws the face — usually `RecordMap` — so Leaflet
 *  stays optional: `List` never imports the drawing, and never loads the library. */
/* Through `unknown`, like `Present`: the children take the set, so the props are invariant in `T`. */
const MapSlot = slot("map", (_props: ListMap<never>): ReactNode => null) as unknown as <T>(
  props: ListMap<T>,
) => ReactNode;

/** Records on a drawing of the place (`FloorPlan`). */
const PlanSlot = slot("plan", (_props: ListPlan<never>): ReactNode => null) as <T>(
  props: ListPlan<T>,
) => ReactNode;

/** Records waiting, categorized into lanes (`RecordQueue`). */
const QueueSlot = slot("queue", (_props: ListQueue<never>): ReactNode => null) as <T>(
  props: ListQueue<T>,
) => ReactNode;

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

/* Through `unknown`, like `TableSlot`: the set both gives a `T` (`items`) and takes one
   (`press`), so the props are invariant in `T`. */
const Present = slot(
  "present",
  (_props: ListPresentProps<never>): ReactNode => null,
) as unknown as <T>(props: ListPresentProps<T>) => ReactNode;

/** The presentations written with `List.Present`, checked once: an id that repeats or that
 *  shadows a built-in one would make the switcher offer two buttons for one thing. */
function facesOf<T>(nodes: readonly ReactNode[]): ListFace<T>[] {
  const faces = nodes
    .filter((node) => slotOf<SlotName>(node) === "present")
    .map((node) => propsOf<ListPresentProps<T>>(node)!)
    .map(({ children, ...face }) => ({ ...face, render: children }));
  for (const [at, face] of faces.entries()) {
    if (face.id in PRESENT_OF || faces.findIndex((one) => one.id === face.id) !== at) {
      throw new Error(`List.Present: «${face.id}» is already a presentation of this list`);
    }
  }
  return faces;
}

export type ListProps<T extends object> = {
  items: readonly T[];
  keyOf: (item: T) => string;

  /** The list is a FIELD of a record — a one2many / many2many — and not a screen: a
   *  one-line bar that does not stick. See «A list INSIDE a record» above. */
  embedded?: boolean;

  /** Which surface the BAR sits on. `canvas` (the default) is a light control
   *  bar; `chrome` turns it into a dark band, an explicit choice: the
   *  application bar is the screen's only dark band, same as a record's
   *  rail. */
  surface?: Surface;

  /** How the set is split. It belongs to the SET and not to a face: switching
   *  presentation cannot lose it. */
  group?: ListGroup<T>;
  selection?: {
    has: (id: string) => boolean;
    toggle: (id: string) => void;
    count: number;
    clear: () => void;
    actions?: ReactNode;
    /** Every record that matches, not just the page — see `ListViewProps`. */
    matching?: { total: number; onSelect: () => void };
  };

  /** The order, which also belongs to the set: a list of criteria, the first rules and the
   *  rest break ties. Empty is «como llegaron». */
  sort?: readonly SortState[];
  onSortChange?: (next: SortState[]) => void;
  /** Which fields can be sorted by in the faces that do NOT have headers
   *  to click on. */
  sortable?: readonly SortField<T>[];

  /** Which face is being looked at. Without this, the first one written. */
  present?: ListPresent;
  onPresentChange?: (next: ListPresent) => void;

  onOpen?: (item: T) => void;
  onPeek?: (item: T) => void;
  isPeeked?: (item: T) => boolean;
  /** «Abrir en…» in the row's ways: the other places its record opens (see `ListViewProps`). */
  openTargets?: readonly OpenTarget[];
  onOpenIn?: (item: T, to: OpenTarget) => void;
  /** What a press on the row's body does when both ways in exist. `peek` (the default) looks
   *  without leaving the list; `open` goes to the record — a workspace whose rule is «a row
   *  opens the page» (the composer's) says `open`, and 👁 stays for the look. */
  rowClick?: "peek" | "open";
  /** The list CHOOSES instead of opening — a «Buscar más…», a chooser a workspace asked for:
   *  a press on a row (its body, its name, a card) calls this, and the row offers no 👁 / ↗.
   *  For several at once, give `selection` too and toggle it here. */
  onChoose?: (item: T) => void;

  /** Nothing in it can be acted on: no opening, peeking, selecting, creating nor row
   *  actions — a list to read, like the lines of a record in view mode. One switch, so whoever
   *  passes the handlers generically does not have to strip them one by one. */
  readOnly?: boolean;

  /** The set's states, in a single place.
   *
   *  `loading` is the FIRST reading: there are no rows yet, and the skeleton is drawn.
   *  `refreshing` is asking again with rows in hand —something was typed in the search, the
   *  page changed—: the rows stay and a discreet bar says that a question is
   *  being asked. Swapping them for a skeleton on every question made the table flicker, and a
   *  click could land on a row that was no longer there.
   *
   *  `onRetry` asks the failed question again: with it, the failure offers «Reintentar». */
  state?: {
    loading?: boolean;
    refreshing?: boolean;
    error?: string | null;
    onRetry?: (() => void) | undefined;
  };
  /** Empty BECAUSE OF A FILTER is another situation: content is not missing, a
   *  cut is in excess. */
  filtered?: boolean;
  empty?: ListEmpty;

  children?: ReactNode;
};

export function List<T extends object>({
  items,
  keyOf,
  embedded,
  surface,
  group,
  selection: selectWith,
  sort,
  onSortChange,
  sortable,
  present,
  onPresentChange,
  onOpen: openWith,
  onPeek: peekWith,
  isPeeked,
  openTargets,
  onOpenIn,
  readOnly = false,
  rowClick,
  onChoose,
  state,
  filtered,
  empty,
  children,
}: ListProps<T>) {
  const top = flatten(children);
  const onOpen = readOnly ? undefined : openWith;
  const onPeek = readOnly ? undefined : peekWith;
  const selection = readOnly ? undefined : selectWith;

  const bar = flatten(propsOf<BarProps>(pick(top, "bar"))?.children);
  const crumbs = propsOf<CrumbsProps>(pick(bar, "crumbs"))?.crumbs;
  const identity = propsOf<ListIdentity>(pick(bar, "identity"));
  const search = propsOf<NodeProps>(pick(bar, "search"))?.children;
  const actions = propsOf<NodeProps>(pick(bar, "actions"))?.children;
  const dock = propsOf<ListDock>(pick(bar, "dock"));
  const pagination = propsOf<NodeProps>(pick(bar, "pagination"))?.children;
  const views = propsOf<NodeProps>(pick(bar, "views"))?.children;
  const metrics = propsOf<NodeProps>(pick(top, "metrics"))?.children;
  const filters = propsOf<NodeProps>(pick(top, "filters"))?.children;

  const rows = propsOf<RowsProps<T>>(pick(top, "rows"));
  const table = propsOf<TableProps<T>>(pick(top, "table"));
  const board = propsOf<BoardProps<T>>(pick(top, "board"));
  const tiles = propsOf<TilesProps<T>>(pick(top, "tiles"));
  const sheet = propsOf<SheetProps<T>>(pick(top, "sheet"));
  const report = propsOf<ListReport>(pick(top, "report"));
  const pivot = propsOf<ListPivot<T>>(pick(top, "pivot"));
  const chart = propsOf<ListChart<T>>(pick(top, "chart"));
  const calendar = propsOf<ListCalendar<T>>(pick(top, "calendar"));
  const gantt = propsOf<ListGantt<T>>(pick(top, "gantt"));
  const timeline = propsOf<ListTimeline<T>>(pick(top, "timeline"));
  const compare = propsOf<ListCompare<T>>(pick(top, "compare"));
  const review = propsOf<ListReview<T>>(pick(top, "review"));
  const map = propsOf<ListMap<T>>(pick(top, "map"));
  const plan = propsOf<ListPlan<T>>(pick(top, "plan"));
  const queue = propsOf<ListQueue<T>>(pick(top, "queue"));

  /* The faces there are, are the ones written, IN THAT ORDER. The switcher
     cannot offer one that cannot be drawn, because the one drawn and the
     one offered are the same node. */
  const faces = [
    ...facesOf<T>(top),
    ...(map === undefined
      ? []
      : [
          {
            id: "map",
            label: map.label ?? "",
            icon: map.icon ?? MapPin,
            wide: map.wide,
            render: map.children,
          },
        ]),
  ];
  const presents = top.flatMap((node): ListPresent[] => {
    const name = slotOf<SlotName>(node);
    if (name === "present") return [propsOf<ListPresentProps<T>>(node)!.id];
    const builtIn = name === undefined ? undefined : PRESENT_OF[name];
    return builtIn === undefined ? [] : [builtIn];
  });

  /* The escape hatch: what the archetype did not foresee is drawn anyway, below.
     Something showing up here is the sign that the archetype is missing a piece. */
  const rest = loose(top, ["bar", "metrics", "filters", "present", ...FACES]);

  return (
    <ListView<T>
      items={items}
      keyOf={keyOf}
      row={
        rows === undefined
          ? () => ({ name: "" })
          : readOnly
            ? (item: T) => {
                const { actions: _actions, ...rest } = rows.row(item);
                return rest;
              }
            : rows.row
      }
      rowHeader={rows?.header}
      identity={identity}
      crumbs={crumbs}
      embedded={embedded}
      surface={surface}
      search={search ?? undefined}
      actions={actions ?? undefined}
      dock={dock === undefined || readOnly ? undefined : dock}
      pagination={pagination ?? undefined}
      views={views ?? undefined}
      metrics={metrics ?? undefined}
      filters={filters ?? undefined}
      {...(table === undefined
        ? {}
        : {
            /* Read-only: a cell that opens an editor is an action too. */
            columns: readOnly
              ? table.columns.map(({ edit: _edit, ...c }) => c)
              : table.columns,
            ...(table.totals === undefined ? {} : { totals: table.totals }),
            ...(table.detail === undefined ? {} : { detail: table.detail }),
            tree: table.tree,
            ...(table.create === undefined || readOnly ? {} : { create: table.create }),
            /* Read-only: moving a record is writing its position. */
            ...(table.onReorder === undefined || readOnly
              ? {}
              : { onReorder: table.onReorder }),
            ...(table.visibleColumnIds === undefined
              ? {}
              : { visibleColumnIds: table.visibleColumnIds }),
            ...(table.onVisibleColumnIdsChange === undefined
              ? {}
              : { onVisibleColumnIdsChange: table.onVisibleColumnIdsChange }),
            arrangeable: table.arrangeable,
            columnLayout: table.columnLayout,
            onColumnLayoutChange: table.onColumnLayoutChange,
          })}
      /* What is done to a row is the SET's, not the table's: the rows draw the same ones, so
         switching presentation loses none. Read-only: none. */
      rowActions={readOnly ? undefined : (table?.rowActions ?? rows?.rowActions)}
      card={board?.card}
      boardStages={board?.stages}
      tiles={tiles}
      sheet={
        sheet?.columns === undefined || sheet.cell === undefined
          ? undefined
          : (sheet as ListSheet<T>)
      }
      report={report}
      pivot={pivot}
      chart={chart}
      calendar={calendar}
      gantt={gantt}
      timeline={timeline}
      compare={compare}
      review={review}
      plan={plan}
      queue={queue}
      faces={faces.length === 0 ? undefined : faces}
      presents={presents.length === 0 ? undefined : presents}
      /* Without `present`, the first face written — as documented. Falling to the view's
         default («rows») drew empty lines for a list that wrote only `List.Table`. */
      {...(present === undefined
        ? presents[0] === undefined
          ? {}
          : { present: presents[0] }
        : { present })}
      onPresentChange={onPresentChange}
      group={group}
      selection={selection}
      sort={sort}
      onSortChange={onSortChange}
      sortable={sortable}
      onOpen={onOpen}
      onPeek={onPeek}
      isPeeked={isPeeked}
      openTargets={openTargets === undefined || readOnly ? undefined : openTargets}
      onOpenIn={onOpenIn === undefined || readOnly ? undefined : onOpenIn}
      rowClick={rowClick}
      onChoose={onChoose === undefined || readOnly ? undefined : onChoose}
      state={state}
      filtered={filtered}
      empty={empty}
    >
      {rest.length === 0 ? undefined : rest}
    </ListView>
  );
}

List.Bar = Bar;
List.Crumbs = Crumbs;
List.Identity = Identity;
List.Search = Search;
List.Actions = Actions;
List.Dock = Dock;
List.Pagination = Pagination;
List.Views = Views;
List.Metrics = Metrics;
List.Filters = Filters;
List.Rows = Rows;
List.Table = TableSlot;
List.Board = Board;
List.Tiles = Tiles;
List.Sheet = SheetSlot;
List.Report = Report;
List.Pivot = Pivot;
List.Chart = ChartSlot;
List.Calendar = CalendarSlot;
List.Gantt = GanttSlot;
List.Timeline = TimelineSlot;
List.Compare = CompareSlot;
List.Review = ReviewSlot;
List.Map = MapSlot;
List.Plan = PlanSlot;
List.Queue = QueueSlot;
List.Present = Present;
