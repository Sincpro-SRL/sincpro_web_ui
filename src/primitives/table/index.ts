/* `Table` draws and is used on its own — glancing at an invoice's lines needs no grouping —;
   `DataTable` is a set of records: ordered, grouped, chosen. */
export { CELL_TONE } from "@sincpro/web-ui/primitives/table/cellTone";
export {
  arrangeColumns,
  type ColumnLayout,
  isArranged,
  moveColumn,
  pinColumn,
  resizeColumn,
} from "@sincpro/web-ui/primitives/table/columnLayout";
export type {
  Aggregate,
  DataColumn,
  YesNoColumn,
} from "@sincpro/web-ui/primitives/table/dataColumn";
export { DataTable, type DataTableProps } from "@sincpro/web-ui/primitives/table/DataTable";
export type { DataTableCreate } from "@sincpro/web-ui/primitives/table/DraftRow";
export { EditableTable } from "@sincpro/web-ui/primitives/table/EditableTable";
export {
  sectionLines,
  type StackPlace,
  stackPlaces,
  type TabTarget,
  tabTarget,
} from "@sincpro/web-ui/primitives/table/editRules";
export type {
  EditableTableProps,
  EditAdd,
  EditBands,
  EditCellState,
  EditColumn,
  EditFlag,
  EditLayout,
  EditRowState,
  PastedAt,
  PastedRange,
} from "@sincpro/web-ui/primitives/table/editTypes";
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
export type { GroupColumn, PileChoice } from "@sincpro/web-ui/primitives/table/tableEntries";
export {
  openToLevel,
  type TableTree,
  treeRows,
} from "@sincpro/web-ui/primitives/table/treeRows";
export type { SortingMode } from "@sincpro/web-ui/primitives/table/useTableSet";
