"use client";

import { columnText } from "@sincpro/web-ui/components/lines/lines";
import type { LineItemColumn, LineStructure } from "@sincpro/web-ui/components/lines/types";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { TextInput } from "@sincpro/web-ui/primitives/field/Field";
import type { EditBands, EditColumn } from "@sincpro/web-ui/primitives/table/editTypes";

/* What `LineItems` tells the grid: each column of a line as one the grid can draw and edit, and
   the lines that are bands across it. */

/** A line's column as the grid's. Without `canChange` its control is not offered. */
export function gridColumn<T>(column: LineItemColumn<T>, canChange: boolean): EditColumn<T> {
  const { edit } = column;
  return {
    id: column.id,
    header: column.header,
    width: column.width,
    numeric: column.numeric,
    stack: column.stack,
    brief: column.brief,
    fill: column.fill,
    render: (line) => {
      /* `cell` draws it; without one, `text` is how it READS — the raw `value` is what the
         search and the sort compare («3» is a unit id; «caja ×12» is what it says). */
      const drawn = column.cell === undefined ? columnText(column, line) : column.cell(line);
      /* An amount never breaks in two: «Bs.» over «12.500,00» reads as two values. */
      return column.numeric === true ? (
        <span className="whitespace-nowrap">{drawn}</span>
      ) : (
        drawn
      );
    },
    /* The control takes the column's width and does not impose its own: an input's natural
       width is twenty characters, and in an auto-sized table that pushes the amounts off the
       card the moment a row goes into editing. And it knows how wide the cell is, to leave out
       what would not let its figure be seen. */
    edit:
      edit === undefined || !canChange
        ? undefined
        : (line, set) => <div className="@container/cell">{edit(line, set)}</div>,
  };
}

/** The sections and notes, as bands across the grid. They are always written in place. */
export function gridBands<T>(
  structure: LineStructure<T>,
  columns: readonly LineItemColumn<T>[],
  canChange: boolean,
  copy: UiCopy,
): EditBands<T> {
  return {
    kind: (line) => {
      const kind = structure.kind(line);
      return kind === "line" ? null : kind;
    },
    render: (line) => structure.text(line),
    edit: canChange
      ? (line, set) => (
          <TextInput
            aria-label={
              structure.kind(line) === "section" ? copy.lines.section : copy.lines.note
            }
            value={structure.text(line)}
            onChange={(text) => set(structure.withText(line, text))}
          />
        )
      : undefined,
    total: (column, under) =>
      columns.find((one) => one.id === column.id)?.subtotal?.(under) ?? null,
  };
}
