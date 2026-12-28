import type { RecordCalendarProps } from "@sincpro/web-ui/components/calendar/RecordCalendar";
import type { RecordGanttProps } from "@sincpro/web-ui/components/gantt/RecordGantt";
import type { BoardStages } from "@sincpro/web-ui/components/listing/BoardColumns";
import type { ChartComparison } from "@sincpro/web-ui/components/listing/ChartExplorer";
import type { ListIdentity } from "@sincpro/web-ui/components/listing/ListingBar";
import type { CardWays, ListSet } from "@sincpro/web-ui/components/listing/listSet";
import type { RecordCompareProps } from "@sincpro/web-ui/components/listing/RecordCompare";
import type { RecordReviewProps } from "@sincpro/web-ui/components/listing/RecordReview";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import type { SortField } from "@sincpro/web-ui/components/listing/SortPanel";
import type { ViewIcon } from "@sincpro/web-ui/components/listing/ViewSwitcher";
import type { FloorPlanProps } from "@sincpro/web-ui/components/plan/FloorPlan";
import type { RecordQueueProps } from "@sincpro/web-ui/components/queue/RecordQueue";
import type { DockLook } from "@sincpro/web-ui/components/record/ActionDock";
import type { DockAction } from "@sincpro/web-ui/components/record/dock";
import type { RecordTimelineProps } from "@sincpro/web-ui/components/timeline/RecordTimeline";
import type { ChartKind, ChartOrder } from "@sincpro/web-ui/foundations/chart";
import type {
  GroupableField,
  Grouping,
  GroupLevel,
} from "@sincpro/web-ui/foundations/grouping";
import type { Pivot, PivotKey, PivotSpec } from "@sincpro/web-ui/foundations/pivot";
import type { OpenTarget, Surface, Tone } from "@sincpro/web-ui/foundations/types";
import type { ColumnLayout } from "@sincpro/web-ui/primitives/table/columnLayout";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import type { DataTableCreate } from "@sincpro/web-ui/primitives/table/DraftRow";
import type { PivotTableProps } from "@sincpro/web-ui/primitives/table/PivotTable";
import type {
  ReportCell,
  ReportColumn,
  ReportRow,
} from "@sincpro/web-ui/primitives/table/ReportTable";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import type { SheetCell, SheetColumn } from "@sincpro/web-ui/primitives/table/SheetTable";
import type { SortState } from "@sincpro/web-ui/primitives/table/sorting";
import type { PileChoice } from "@sincpro/web-ui/primitives/table/tableEntries";
import type { TableTree } from "@sincpro/web-ui/primitives/table/treeRows";
import type { SortingMode } from "@sincpro/web-ui/primitives/table/useTableSet";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The ways of looking at a set. The union lives in `components/listing/set.ts`, which is
 * where its copy already lived.
 *
 * The six are the SAME set looked at differently, and that is why they share a bar.
 * What changes between them is what the code knows about the columns — and, in the
 * pivot, that the screen's rows are no longer the set's rows.
 */
export type { ListPresent };

/** What an item looks like when the presentation is rows. */
export type RowOf = {
  icon?: LucideIcon;
  /** A person or a company: its face in the icon's place — the photo or the initials. */
  avatar?: { name: string; src?: string };
  name: string;
  tags?: ReactNode;
  meta?: string;
  /** What this resource produced, hanging underneath. */
  children?: ReactNode;
  actions?: ReactNode;
};

/* The set a presentation draws from lives in listing, so a component can take it without
   importing a view. Re-exported here: whoever already read it from the view keeps reading it. */
export type { CardWays, ListSet };

/** A presentation the application writes, as the list receives it from `List.Present`. */
export type ListFace<T> = {
  id: string;
  /** Its name in the switcher — the `title` and the accessible name of its button. */
  label: string;
  icon: ViewIcon;
  /** It needs width (a grid of columns): a narrow list does not offer it. */
  wide?: boolean;
  render: (set: ListSet<T>) => ReactNode;
};

/** A crumb of the list: where I came from. */
export type ListCrumb = { label: string; onClick?: () => void };

export type ListEmpty = {
  sentence: string;
  action?: ReactNode;
  /** The empty that IS the screen — a title, and an icon or the application's illustration
   *  (`Empty`'s). Without them it is the quiet sentence. */
  title?: string;
  icon?: LucideIcon;
  illustration?: ReactNode;
  /** Empty because of a filter is ANOTHER situation: content is not missing,
   *  there is an extra narrowing. Telling «importá tus facturas» to someone who has 180
   *  and mistyped a name is answering a different question. */
  whenFiltered?: {
    sentence: string;
    action?: ReactNode;
    title?: string;
    icon?: LucideIcon;
    illustration?: ReactNode;
  };
};

/**
 * A list's grouping: the CONTRACT of `foundations/grouping.ts` plus the only thing
 * a table needs on top.
 *
 * The six presentations split the set with the SAME tree and the same
 * keys — the table included. The only thing a table adds is a question of
 * VISIBILITY: grouping by a field whose column is hidden would leave buckets
 * whose criterion is seen nowhere, so that column is restored, and to
 * restore it we must know which one it is. That is `columnOf`, and nothing more: the bucket's
 * key does not come from a column.
 *
 * It goes here and not in the contract so that a view with no columns does not have
 * to pretend it has them.
 */
export type ListGroup<T extends object> = Grouping<T> & {
  /** Which COLUMN answers for each level, to restore it when it is hidden.
   *  Without this, the one called like the field or the one that declares it in `field`. */
  columnOf?: (level: GroupLevel) => string | undefined;
};

/**
 * A list's SHEET: the columns and how each cell is read.
 *
 * It is declared when the columns come from the FILE and the code does not know which
 * they are. For a set of records it is not needed: it comes from the `columns` the
 * list already declared.
 */
export type ListSheet<T> = {
  renderCell?: (item: T, cell: SheetCell) => ReactNode;
  columns: readonly SheetColumn[];
  /** A cell's value. `null` is a missing value and `""` an empty cell: they are
   *  different things and the engine tells them apart, so the interface does too. */
  cell: (item: T, column: SheetColumn, columnIndex: number) => string | number | null;
  /** Which cells are painted and with what: an imputed value, an out-of-range one. */
  tone?: (item: T, column: SheetColumn, columnIndex: number) => Tone | undefined;
  note?: (item: T, column: SheetColumn, columnIndex: number) => string | undefined;
  height?: number | "auto";
  /** What the fixed column on the left says. Without this, the row number. */
  rowLabel?: (item: T, index: number) => string;
  /** Present = the sheet is edited as a sheet. It receives the raw text;
   *  converting it to the column's type is the domain's job, not this layer's. */
  onCommit?: (item: T, column: SheetColumn, columnIndex: number, next: string) => void;
  editable?: (item: T, column: SheetColumn, columnIndex: number) => boolean;
  /** Present = the sheet adds rows: «add a row» under it, and `Enter` on the last row.
   *  The consumer appends the item; the sheet lands on it. Not while grouped. */
  onAddRow?: () => void;
};

/**
 * A list's REPORT: the periods and the hierarchy that ends in totals.
 *
 * The rows go apart from `items` and that is deliberate: a balance is not the flat
 * grouped list —«Total Activos» is a sum of sums— and the archetype cannot
 * invent that hierarchy. Whoever knows the domain builds it, as they already build
 * `columns`.
 */
export type ListReport = {
  onCell?: (cell: ReportCell) => void;
  columns: readonly ReportColumn[];
  /**
   * The report's lines, when the DOMAIN builds them.
   *
   * A balance is not the flat grouped list —«Total Activos» is a sum of
   * sums— and the archetype cannot invent that hierarchy.
   *
   * **Without this, the report is built from the buckets**: each level is a line
   * with its aggregates, and the deepest are the rows. It is the same set the
   * other four presentations see, counted — which is what someone expects
   * when going from «tabla» to «informe» with two levels set.
   */
  rows?: readonly ReportRow[];
  /** Which groups start open. None by default: a balance with everything
   *  unfolded is four hundred lines and what is looked at first is the
   *  totals. */
  defaultOpen?: readonly string[];
  height?: number;
};

/**
 * A list's PIVOT: the two axes and the measures folded at the crossing.
 *
 * It is the presentation in which **the screen's rows stop being the
 * records**: a row is a bucket and so is a column, so there is nothing
 * to choose or to open, and what is read is at the crossing.
 *
 * Hence it comes folded from two possible places, just like the buckets of
 * a grouped list:
 *
 *     folded   folded by whoever keeps the data. It is the normal case as soon as the
 *              set does not fit in the browser: counting 187 overdue ones cannot be
 *              answered by the twelve rows that were downloaded.
 *     spec     folded by this machine, with the rows in hand.
 *
 * Both draw the same because they draw the same type.
 */
export type ListPivot<T> = {
  /** The already folded pivot. It wins over `spec` when both are present: if someone
   *  with the whole set already answered, there is nothing to recompute. */
  folded?: Pivot;
  /**
   * How to build it in here. The measures bring their fold, and the margins come
   * from the BASE and not from summing cells — see `foundations/pivot.ts`.
   *
   * Whoever also needs the grid IN HAND —to download it as a sheet with
   * `downloadPivot`, for example— folds it with `pivotFrom` and passes it through
   * `folded`: that way the one drawn and the one downloaded are the same object, and not
   * two that might not match.
   */
  spec?: PivotSpec<T>;
  /** What happens when a crossing is pressed: open the rows that fell there. */
  onCell?: PivotTableProps["onCell"];
  height?: number | string;
  /** The fields the person may pivot by. With them (and `spec`) the pivot is EXPLORED — axes,
   *  measures and download on the grid (`PivotExplorer`) — and its rows follow the search
   *  bar's grouping while there is one; `spec.rows` / `spec.columns` are where it starts. */
  fields?: readonly GroupableField[];
  /** Which of `spec.measures` start on. The first one by default. */
  defaultMeasures?: readonly string[];
};

/**
 * A list's CHART: Odoo's graph view. It reads the same as the pivot —a
 * `Pivot`, folded here with `spec` or outside with `folded`— and draws it as bars, lines or
 * a pie. Its levels FOLLOW the search's grouping: the first goes on the axis and the rest
 * are the series, as in Odoo.
 */
export type ListChart<T> = {
  /** Folded by whoever keeps the data. Its axes are its own and are not edited here. */
  folded?: Pivot;
  /** How to fold it here, with the rows in hand: `rows` is the axis, `columns` the series. */
  spec?: PivotSpec<T>;
  /** Which fields it can be split by. With this the axes are chosen on the chart. */
  fields?: readonly GroupableField[];
  /** The measure it opens with. The first of `spec.measures`; `COUNT_MEASURE` for the count. */
  defaultMeasure?: string;
  /** Several measures, each its own chart (never two scales on one axis). */
  defaultMeasures?: readonly string[];
  kind?: ChartKind;
  /** How it opens: stacked (the default, as in Odoo), cumulative, ordered. */
  stacked?: boolean;
  cumulative?: boolean;
  order?: ChartOrder;
  /** The previous period, to draw beside it: the records of then and their names. */
  compare?: ChartComparison<T>;
  /** A bar, a point or a slice: open the records that fell there. */
  onPoint?: (category: PivotKey, series?: PivotKey) => void;
  height?: number | string;
  /** The name it is downloaded under. */
  fileName?: string;
};

/**
 * A list's actions FLOATING (`List.Dock`, the record's `ActionDock`): what the
 * list starts, as a pill in its bar, and what is done to the chosen rows, as a pill floating at
 * the bottom while some are chosen («3 elegidas ✕ · Enviar · Imprimir ▾ · ⋯») — the search
 * stays in the bar.
 */
export type ListDock = {
  /** What the list starts or does to the whole set — «Nuevo» (the primary), «Importar»,
   *  «Exportar ▸» —, in place of `List.Actions`. */
  actions?: readonly DockAction[];
  /** What is done to the CHOSEN rows — «Enviar», «Imprimir ▸», «Archivar». Give the list a
   *  `selection` too. */
  selection?: readonly DockAction[];
  /** Where the list's actions go: the BAR's buttons, or ONE pill floating at the BOTTOM of the
   *  screen, centred, named by the list it acts on. Absent, the view style decides
   *  (`ViewStyleProvider`): `traditional` → `bar`, `modern` → `bottom`; a collection
   *  (`embedded`) keeps them on its line. In the modern bar, `bar` puts them at the start of the
   *  controls' row. */
  placement?: "bar" | "bottom";
  /** Where the chosen rows' actions go: the BAR in place of the search, or floating at the
   *  BOTTOM while the search stays in the bar. Absent, the view style decides
   *  (`ViewStyleProvider`): `traditional` → `bar`, `modern` → `bottom`. In a collection
   *  (`embedded`) the floating pill takes the record's place — a screen has one (`DockHost`). */
  selectionPlacement?: "bottom" | "bar";
  /** The pill's band — `chrome` (dark) or `canvas` (light) — or `bare`, the bar's buttons. By
   *  default `bare` in the bar and `chrome` floating. */
  look?: DockLook;
  /** How many secondary actions each pill shows before «Más». */
  visible?: number;
  /** The toolbars' names: «Acciones de las facturas», «Acciones de las elegidas». */
  label?: string;
  selectionLabel?: string;
};

/** What is chosen of the set, kept by the screen: it holds in every face. */
export type ListSelection = {
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  count: number;
  clear: () => void;
  /** What is done to the chosen ones, in the bar. As data, and floating: `List.Dock`. */
  actions?: ReactNode;
  /** Every record that matches, not just the page: «Elegir los 187 que coinciden». The total
   *  is the server's; `onSelect` makes the selection mean «all of them». */
  matching?: { total: number; onSelect: () => void };
  /** A whole group, from the check on its band — while the set is grouped. `key` is the
   *  pile's `pathKey`; `state` is `"some"` while only part of it is chosen. Whoever keeps the
   *  selection decides what «the group» means (its question on the server, not the rows in
   *  hand: a closed group holds none). */
  groups?: PileChoice;
};

/** How the set stands. Every view used to assemble these with three nested ternaries, and
 *  «empty because of a filter» and «really empty» got mixed up in half the screens. */
export type ListState = {
  /** The FIRST reading: there are no rows yet, and the skeleton is drawn. */
  loading?: boolean;
  /** Asking again with rows in hand —something was typed in the search, the page changed—: the
   *  rows stay and a discreet bar says that a question is being asked. Swapping them for a
   *  skeleton on every question made the table flicker, and a click could land on a row that
   *  was no longer there. */
  refreshing?: boolean;
  error?: string | null;
  /** Asks the failed question again: with it, the failure offers «Reintentar». */
  onRetry?: (() => void) | undefined;
};

/** The set a list is of, and what is true of it in every face: its records, their order and
 *  groups, which are chosen, how it stands, and what a press on one does. */
export type ListSetProps<T extends object> = {
  items: readonly T[];
  keyOf: (item: T) => string;

  /** The list is a FIELD of a record (a one2many / many2many) and not a screen: the bar is one
   *  line — search, count, sort, columns, switcher, actions —, it does not stick and it does
   *  not move into the frame's header. Identity and crumbs are not drawn: the record around it
   *  already says them. See `List`'s header. */
  embedded?: boolean;

  /** Which surface the BAR sits on. `canvas` (the default) is a light control bar; `chrome`
   *  turns it into a dark band, an explicit choice: the application bar is the screen's only
   *  dark band, same as a record's rail. */
  surface?: Surface;

  /** How the set is split. It belongs to the SET and not to a face: switching presentation
   *  cannot lose it. */
  group?: ListGroup<T>;
  selection?: ListSelection;

  /** The order of the set, outermost first: «by date, then by customer». It belongs to the SET
   *  and not to the presentation: switching from table to rows has no reason to lose it. Empty
   *  or absent is «as they came». */
  sort?: readonly SortState[];
  onSortChange?: (next: SortState[]) => void;
  /**
   * Which fields it can be sorted by, for the faces that do NOT have headers to click on.
   *
   * Without this, sorting exists only in the table — and then switching to rows or to a board
   * does not lose the order set, it loses the ability to sort. The table also keeps its
   * headers: they are two doors to the same thing, and the headers' one is faster where it
   * exists.
   */
  sortable?: readonly SortField<T>[];
  /**
   * Who puts the records in the order `sort` says.
   *
   * `client`, the default: the list, once for every face, by what the field's `value` reads in
   * `sortable` — else its column's. `server`: they come in it — a page of a longer set, which
   * nobody can put in order from here —, and the list only draws it and says what was asked. A
   * field of `sortable` with no `value` says that too: sorted by one, nothing is moved.
   */
  sortingMode?: SortingMode;

  /** Which face is being looked at. Without this, the first one written. */
  present?: ListPresent;
  onPresentChange?: (next: ListPresent) => void;

  onOpen?: (item: T) => void;
  onPeek?: (item: T) => void;
  isPeeked?: (item: T) => boolean;
  /** The OTHER places a row's record opens — beside, a window, a modal —, offered as «Abrir
   *  en…» among the row's ways in (next to 👁 and ↗), so an application does not draw a second
   *  set beside the name. The workspace says which it has; `onOpenIn` opens there. */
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

  state?: ListState;
  /** Empty BECAUSE OF A FILTER is another situation: content is not missing, a cut is in
   *  excess. */
  filtered?: boolean;
  empty?: ListEmpty;
};

/** `List.Rows`: a record as a line. */
export type ListRows<T> = {
  row: (item: T) => RowOf;
  /**
   * The labels of a row's zones, above all of them. Without this there is no header: a list of
   * five files with the name and nothing else does not need it.
   *
   * They are not columns. A row has a name, ONE already formatted `meta` string and a column of
   * chips: that is what is labelled, and why the view writes them and `columns` does not.
   */
  header?: { name: string; meta?: string; tags?: string };
  /** What is done to ONE row without entering it, for a list without a table. With a
   *  `List.Table` that declares its own, those are the set's: the rows draw them too. */
  rowActions?: ((item: T) => readonly RowAction[]) | undefined;
};

/** `List.Table`: a record as a row of columns. */
export type ListTable<T extends object> = {
  columns: readonly DataColumn<T>[];
  /** EXACTLY which columns are on screen, when the screen decides it: a column added later is
   *  not among them. Required ones stay even if omitted. What each person hides or brings is in
   *  `columnLayout`. */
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
  /** What is done to ONE row without entering it — in the table AND in the rows, which draw the
   *  same ones, so switching presentation loses none. They are drawn hidden and appear on the
   *  row being pointed at (always on touch). */
  rowActions?: (item: T) => readonly RowAction[];
  /** Write a new record as one more row of the table — Odoo's editable list. The columns that
   *  declare `input` get a control in that row. While a record is being written the table shows
   *  even if the set is empty. See `DataTable`'s header. */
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

/** `List.Board`: a record as a card of a board. Without `card`, the card comes from what
 *  `List.Rows` already says — the name, the `meta` and the chips —; writing it anyway is
 *  declaring that THIS list can be seen as a board. */
export type ListBoard<T> = {
  /** `ways` carries the list's rule of what a press does — call `ways.press` from the card. */
  card?: (item: T, ways: CardWays) => ReactNode;
  /** One column per stage, with drag (and Alt + ← / →) to move a card between them. */
  stages?: BoardStages<T>;
};

/** `List.Tiles`: a grid of `RecordCard layout="tile"` — a till's products, a shop's items.
 *  Without `card`, the tile comes from what `List.Rows` says (name, meta, chips). */
export type ListTiles<T> = {
  /** `ways` carries the list's rule of what a press does — call `ways.press` from the tile. */
  card?: (item: T, ways: CardWays) => ReactNode;
  /** How wide a tile gets at least — `sm` a dense back office, `md` a till, `lg` a shop's
   *  storefront. The grid fits as many as the width takes. */
  size?: "sm" | "md" | "lg";
};

/** What the bar of a list holds: everything that belongs to the SET and not to a row. */
export type ListBar = {
  identity?: ListIdentity;
  /** Where I came from. It goes above the bar, and only when the bar is chrome. */
  crumbs?: readonly ListCrumb[];
  /** The search field, already assembled by whoever holds the domain's declarations. */
  search?: ReactNode;
  pagination?: ReactNode;
  /** The switcher's escape hatch: a selector of one's own. */
  views?: ReactNode;
  actions?: ReactNode;
  /** The actions floating: see `ListDock`. */
  dock?: ListDock;
};

/** The list as it is drawn (`ListView`): the set, its bar, and what each face draws from. Its
 *  slots write the same types, so what a slot can say and what is drawn cannot drift apart. */
export type ListViewProps<T extends object> = ListSetProps<T> &
  ListBar &
  Partial<ListTable<T>> & {
    row: (item: T) => RowOf;
    rowHeader?: ListRows<T>["header"];
    /** The metrics that also NARROW: «2 por confirmar», «41 por entregar». They go below the bar
     *  and above the rows — they belong to the set, not to the frame. */
    metrics?: ReactNode;
    /** The quick filters (`List.Filters`): a row under the bar, before the metrics. */
    filters?: ReactNode;

    card?: ListBoard<T>["card"];
    boardStages?: ListBoard<T>["stages"];
    tiles?: ListTiles<T>;
    sheet?: ListSheet<T>;
    report?: ListReport;
    pivot?: ListPivot<T>;
    chart?: ListChart<T>;
    calendar?: ListCalendar<T>;
    gantt?: ListGantt<T>;
    timeline?: ListTimeline<T>;
    compare?: ListCompare<T>;
    review?: ListReview<T>;
    plan?: ListPlan<T>;
    queue?: ListQueue<T>;
    /** The presentations the application wrote (`List.Present`, `List.Map`), by id. */
    faces?: readonly ListFace<T>[];
    /** Which presentations this list offers. Two or more draw the switcher. */
    presents?: readonly ListPresent[];

    /** What the archetype did not foresee: drawn anyway, below. */
    children?: ReactNode;
  };

/** `List.Calendar`: the calendar's own props; the records, their key and «open» are the list's. */
export type ListCalendar<T> = Omit<RecordCalendarProps<T>, "items" | "keyOf" | "onOpen">;

/** `List.Gantt`: the chart's own props; the records, their key and «open» are the list's. */
export type ListGantt<T> = Omit<RecordGanttProps<T>, "items" | "keyOf" | "onOpen">;

/** `List.Timeline`: the planning's own props; the records, their key and «open» are the list's. */
export type ListTimeline<T> = Omit<RecordTimelineProps<T>, "items" | "keyOf" | "onOpen">;

/** `List.Compare`: the comparison's own props; the set is the list's. */
export type ListCompare<T, R = never> = Omit<RecordCompareProps<T, R>, "set">;

/** `List.Review`: the review's own props; the set is the list's. */
export type ListReview<T> = Omit<RecordReviewProps<T>, "set">;

/** `List.Map`: a map face. The application draws it — usually with `RecordMap` — so a list
 *  that never shows a map never loads Leaflet. The set is the list's. */
export type ListMap<T> = {
  label?: string;
  icon?: ViewIcon;
  wide?: boolean;
  children: (set: ListSet<T>) => ReactNode;
};

/** `List.Plan`: the floor plan's own props; the set is the list's. */
export type ListPlan<T> = Omit<FloorPlanProps<T>, "set">;

/** `List.Queue`: the queue's own props; the set is the list's. */
export type ListQueue<T> = Omit<RecordQueueProps<T>, "set">;
