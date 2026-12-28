/* LIST — N records. `List` is written as a TREE: the faces it offers are the ones
   written inside it. `ListView` is the DRAWING behind it and is not published. */
export type { CardWays, ListSet } from "@sincpro/web-ui/components/listing/listSet";
export type { ListPresent } from "@sincpro/web-ui/components/listing/set";
export { List, type ListProps } from "@sincpro/web-ui/views/list/List";
export type { ListPresentProps } from "@sincpro/web-ui/views/list/slots";
export type {
  ListBoard,
  ListCalendar,
  ListChart,
  ListCompare,
  ListCrumb,
  ListEmpty,
  ListGantt,
  ListGroup,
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
  RowOf,
} from "@sincpro/web-ui/views/list/types";
