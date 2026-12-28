/* LISTING — the pieces a collection of N records is drawn with: rows, columns, paging,
   sorting, grouping. The `List` view composes them; any other component may reuse them. What
   draws nothing — the rules of a set's columns, its page sizes, a branch toggled, a level
   named — comes from modules without `"use client"`, so a server component reads it
   (`tests/serverBoundary.test.ts`). */
export { toggleCollapsed } from "@sincpro/web-ui/components/listing/collapsed";
export {
  type ColumnArrange,
  type ColumnControl,
  useColumnControl,
} from "@sincpro/web-ui/components/listing/columns";
export { ColumnsMenu } from "@sincpro/web-ui/components/listing/ColumnsMenu";
export {
  type ColumnSpec,
  defaultVisibleIds,
  laidOutIds,
  layoutShowing,
  reconcileVisible,
  specsFromColumns,
  toggleColumn,
  visibleColumns,
} from "@sincpro/web-ui/components/listing/columnSpecs";
export {
  bestKeysOf,
  chosenOf,
  type CompareBest,
  type CompareField,
  type CompareMatrix,
  fieldDiffers,
  fieldDiffersFrom,
  matrixBestKeys,
  matrixDiffers,
  matrixDiffersFrom,
} from "@sincpro/web-ui/components/listing/compare";
export { Listing } from "@sincpro/web-ui/components/listing/Listing";
export {
  type ListIdentity,
  ListingBar,
  type ListingBarProps,
} from "@sincpro/web-ui/components/listing/ListingBar";
export type {
  ListCounter,
  ListingBarSelection,
} from "@sincpro/web-ui/components/listing/ListingBarParts";
export {
  type CardWays,
  type ListSet,
  plainListSet,
} from "@sincpro/web-ui/components/listing/listSet";
export {
  EMPTY_MAP_BOUNDS,
  type MapBounds,
  mapBoundsOf,
  type MapCluster,
  mapDistanceMeters,
  mapPathFromStops,
  mapPathLengthMeters,
  mapPercentOf,
  mapPinsOf,
  type MapPoint,
  mapPointFromPercent,
  mapPointKey,
  type MapRoute,
  type MapRouter,
  type MapRouteRequest,
  nudgeMapPoint,
  type RecordMapProps,
} from "@sincpro/web-ui/components/listing/map";
export type { ModelCellKind } from "@sincpro/web-ui/components/listing/modelCells";
export {
  type ClaimedField,
  claimedFields,
  columnsFromModel,
  modelCellKind,
  readModelValue,
} from "@sincpro/web-ui/components/listing/modelColumns";
export {
  type CursorSource,
  type Pages,
  type PaginationBridge,
  type ServerPage,
  useCursorPagination,
  usePagination,
} from "@sincpro/web-ui/components/listing/pages";
export { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@sincpro/web-ui/components/listing/pageSizes";
export { Pagination } from "@sincpro/web-ui/components/listing/Pagination";
export {
  RecordCompare,
  type RecordCompareProps,
} from "@sincpro/web-ui/components/listing/RecordCompare";
export { RecordLink } from "@sincpro/web-ui/components/listing/RecordLink";
export {
  RecordReview,
  type RecordReviewProps,
  type ReviewAction,
  type ReviewField,
} from "@sincpro/web-ui/components/listing/RecordReview";
export {
  ReloadControl,
  type ReloadControlProps,
} from "@sincpro/web-ui/components/listing/ReloadControl";
export {
  nextReviewIndex,
  reviewStackOf,
  type ReviewTally,
  reviewTallyOf,
} from "@sincpro/web-ui/components/listing/review";
export { GroupHeader, Row } from "@sincpro/web-ui/components/listing/Row";
export { type Selection, useSelection } from "@sincpro/web-ui/components/listing/selection";
export { type SetControl, useSetControl } from "@sincpro/web-ui/components/listing/set";
export { type TreeControl, useTreeControl } from "@sincpro/web-ui/components/listing/tree";
export {
  type ViewIcon,
  type ViewOption,
  ViewSwitcher,
} from "@sincpro/web-ui/components/listing/ViewSwitcher";

/* The grouping levels' control. The vocabulary is in `foundations/grouping.ts`. */
export { AxisLevels } from "@sincpro/web-ui/components/listing/AxisLevels";
export {
  type BoardColumn,
  BoardColumns,
  type BoardColumnsProps,
  type BoardStages,
} from "@sincpro/web-ui/components/listing/BoardColumns";
export {
  type ChartComparison,
  ChartExplorer,
  type ChartExplorerProps,
} from "@sincpro/web-ui/components/listing/ChartExplorer";
export { ComparisonDelta } from "@sincpro/web-ui/components/listing/ComparisonDelta";
export {
  type GroupingControl,
  useGroupingControl,
} from "@sincpro/web-ui/components/listing/grouping";
export {
  GroupingLevels,
  type GroupingLevelsProps,
} from "@sincpro/web-ui/components/listing/GroupingLevels";
export { levelId, levelLabeler } from "@sincpro/web-ui/components/listing/levels";
export {
  PivotExplorer,
  type PivotExplorerProps,
} from "@sincpro/web-ui/components/listing/PivotExplorer";
export {
  RecordCard,
  type RecordCardField,
  type RecordCardLayout,
} from "@sincpro/web-ui/components/listing/RecordCard";
export { SortMenu, type SortMenuProps } from "@sincpro/web-ui/components/listing/SortMenu";
export type { SortField } from "@sincpro/web-ui/components/listing/SortPanel";
