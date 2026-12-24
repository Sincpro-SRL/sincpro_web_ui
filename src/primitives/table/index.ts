/* The presentation (`Table`) is ours and is used on its own; `DataTable` is the
   wiring to TanStack for grouping and sorting. See the note in `DataTable.tsx`. */
export { CELL_TONE } from "@sincpro/web-ui/primitives/table/cellTone";
export {
  arrangeColumns,
  type ColumnLayout,
  isArranged,
  moveColumn,
  pinColumn,
  resizeColumn,
} from "@sincpro/web-ui/primitives/table/columnLayout";
export {
  type Aggregate,
  type DataColumn,
  DataTable,
  type DataTableCreate,
  type GroupColumn,
  type PileChoice,
  type YesNoColumn,
} from "@sincpro/web-ui/primitives/table/DataTable";
export {
  EditableTable,
  type EditAdd,
  type EditBands,
  type EditCellState,
  type EditColumn,
  type EditFlag,
  type EditLayout,
  type EditRowState,
  type PastedAt,
  type PastedRange,
} from "@sincpro/web-ui/primitives/table/EditableTable";
export {
  sectionLines,
  type StackPlace,
  stackPlaces,
  type TabTarget,
  tabTarget,
} from "@sincpro/web-ui/primitives/table/editRules";
export { levelNameOf } from "@sincpro/web-ui/primitives/table/levels";
export { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
export {
  PivotTable,
  type PivotTableProps,
} from "@sincpro/web-ui/primitives/table/PivotTable";
export {
  type ReportCell,
  type ReportColumn,
  type ReportRow,
  type ReportRowKind,
  ReportTable,
} from "@sincpro/web-ui/primitives/table/ReportTable";
export {
  type RowAction,
  RowActionButtons,
  RowActions,
} from "@sincpro/web-ui/primitives/table/RowActions";
export {
  type SheetCell,
  type SheetColumn,
  type SheetFoot,
  SheetTable,
} from "@sincpro/web-ui/primitives/table/SheetTable";
export {
  compareBy,
  flipSort,
  moveSort,
  pressSort,
  type SortDirection,
  sortPosition,
  type SortState,
} from "@sincpro/web-ui/primitives/table/sorting";
export { Table, Td, Th, THead, Tr } from "@sincpro/web-ui/primitives/table/Table";
export {
  openToLevel,
  type TableTree,
  treeRows,
} from "@sincpro/web-ui/primitives/table/treeRows";
