import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import type { CellPlace } from "@sincpro/web-ui/primitives/table/useColumnLayout";

/* The rows that are not records draw their hairline and their band on the CELLS. The table is
   `border-separate` (a sticky header needs it), and in that model the browser ignores a
   border set on a `<tr>`: the piles' bands had no line under them and the footer none over it. */

/** The attributes of a cell drawn without `Td` — the row being written, the footer, the head over
 *  a control — where its column is. `pinned` is its ground while it stays at the left: opaque,
 *  since the others pass under it. */
export function bareCell(base: string, place: CellPlace | undefined, pinned: string) {
  return {
    style: place?.style,
    className: mergeClasses(
      base,
      place?.sized === true && "overflow-hidden text-ellipsis",
      place?.pinned === true && pinned,
      place?.edge === true && "border-r",
    ),
  };
}
