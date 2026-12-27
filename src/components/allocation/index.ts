/* ONE AMOUNT OVER SEVERAL THINGS — a payment over the invoices it closes, a freight over the
   lines that carry it. The functions are plain. */
export {
  Allocation,
  type AllocationProps,
  type AllocationRow,
} from "@sincpro/web-ui/components/allocation/Allocation";
export {
  type Allocated,
  allocatedTotal,
  type AllocationItem,
  allocationLeft,
  type AllocationProblem,
  allocationProblems,
  spreadByWeight,
  spreadInOrder,
} from "@sincpro/web-ui/components/allocation/spread";
/* What pays and what it pays, the same picture from both ends. */
export {
  Settlement,
  type SettlementDocument,
  type SettlementProps,
  type SettlementSide,
} from "@sincpro/web-ui/components/allocation/Settlement";
