import { pathKey, pileItems } from "@sincpro/web-ui/foundations/grouping";
import type { LineEntry, StackPlace } from "@sincpro/web-ui/primitives/table/editRules";
import type {
  EditableTableProps,
  EditBands,
  EditColumn,
} from "@sincpro/web-ui/primitives/table/editTypes";
import type { LineState } from "@sincpro/web-ui/primitives/table/LineRow";
import type { ReactNode } from "react";

/** What the grid and the cards draw: the same lines, in the same order, in the same state. */
export type DrawnLines<T> = {
  entries: readonly LineEntry<T>[];
  places: readonly StackPlace[];
  /** The lines each section heads, by its id. */
  sections: ReadonlyMap<string, readonly T[]> | null;
  bandOf: (row: T) => ReturnType<EditBands<T>["kind"]>;
  stateOf: (row: T) => LineState;
  /** What the controls of a line write with; `null` while it is read. */
  writerOf: (state: LineState) => ((next: T) => void) | null;
};

/** The identity of what is drawn at a position. */
export function entryKey<T>(entry: LineEntry<T>, getRowId: (row: T) => string): string {
  return entry.kind === "pile" ? `pile:${pathKey(entry.pile.path)}` : getRowId(entry.row);
}

/** What the rows of a group add up to in a column. */
export function pileTotals<T>(
  entry: LineEntry<T> & { kind: "pile" },
  groupTotal: EditableTableProps<T>["groupTotal"],
) {
  const { pile } = entry;
  const inside = pile.piles.length === 0 ? pile.items : pileItems(pile.piles);
  return (column: EditColumn<T>): ReactNode => groupTotal?.(column, inside) ?? null;
}
