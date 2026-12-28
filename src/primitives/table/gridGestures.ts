import { isGrid, pastedGrid } from "@sincpro/web-ui/foundations/pastedGrid";
import type { LineEntry } from "@sincpro/web-ui/primitives/table/editRules";
import type { EditableTableProps } from "@sincpro/web-ui/primitives/table/editTypes";
import type { RowEditing } from "@sincpro/web-ui/primitives/table/useRowEditing";
import type { ClipboardEvent, KeyboardEvent } from "react";

/**
 * What a spreadsheet answers to and a form does not: a range pasted over the table, and «the same
 * as above» (Ctrl/⌘+D).
 *
 * Both are heard on the way DOWN, before the control in hand: a range pasted into an input would
 * land whole in ONE cell, tabs and all. They know where they are by the marks of the cells
 * (`data-column-id`, `data-row-id`), the same in the grid and in a phone's card.
 */
export function gridGestures<T>({
  table: { columns, getRowId, onPasteGrid },
  entries,
  bandOf,
  editing,
}: {
  table: Pick<EditableTableProps<T>, "columns" | "getRowId" | "onPasteGrid">;
  entries: readonly LineEntry<T>[];
  bandOf: (row: T) => "section" | "note" | null;
  editing: Pick<RowEditing<T>, "editing" | "writerOf">;
}) {
  const columnAt = (cell: Element | null) =>
    columns.findIndex((column) => column.id === cell?.getAttribute("data-column-id"));

  return {
    /* A single value is left to the control — and so is TEXT: two lines of an e-mail in a note,
       or in a box of several lines, are not two products. */
    onPaste: (event: ClipboardEvent<HTMLElement>) => {
      const grid = pastedGrid(event.clipboardData.getData("text/plain"));
      if (!isGrid(grid)) return;
      const target = event.target as Element;
      const cell = target.closest("[data-column-id]");
      const isOnBand = cell === null && target.closest("[data-edit]") !== null;
      const isInTextBox = target.closest("textarea, [contenteditable='true']") !== null;
      if (isOnBand || (isInTextBox && grid.every((row) => row.length === 1))) return;
      event.preventDefault();
      event.stopPropagation();
      onPasteGrid?.(grid, {
        rowId: target.closest("[data-row-id]")?.getAttribute("data-row-id") ?? null,
        columnIds: columns.slice(Math.max(0, columnAt(cell))).map((column) => column.id),
      });
    },

    /* The key every spreadsheet answers to. The field writes what it was holding first (it does
       on blur), so what is being typed never lands after the copy. */
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key.toLowerCase() !== "d" || !(event.ctrlKey || event.metaKey)) return;
      if (event.altKey || event.shiftKey) return;
      const control = event.target as HTMLElement;
      const cell = control.closest("[data-column-id]");
      const node = cell?.closest<HTMLElement>("[data-row-id]") ?? null;
      const written = editing.editing;
      if (node === null || written === null) return;
      const lines = entries.flatMap((entry) =>
        entry.kind === "row" && bandOf(entry.row) === null ? [entry.row] : [],
      );
      const at = lines.findIndex((row) => getRowId(row) === written);
      const row = lines[at];
      const above = lines[at - 1];
      const fill = columns[columnAt(cell ?? null)]?.fill;
      if (row === undefined || fill === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      if (above === undefined) return;
      node.focus();
      editing.writerOf(written)(fill(row, above));
      control.focus();
    },
  };
}
