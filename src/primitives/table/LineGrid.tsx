"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { stickyTop } from "@sincpro/web-ui/foundations/stickyStyle";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import {
  type DrawnLines,
  entryKey,
  pileTotals,
} from "@sincpro/web-ui/primitives/table/drawnLines";
import {
  bandContent,
  bandFigures,
  lineCells,
} from "@sincpro/web-ui/primitives/table/editLine";
import type { StackPlace } from "@sincpro/web-ui/primitives/table/editRules";
import type {
  EditableTableProps,
  EditColumn,
} from "@sincpro/web-ui/primitives/table/editTypes";
import {
  BandRow,
  LineRow,
  PileBand,
  useCellPadding,
} from "@sincpro/web-ui/primitives/table/LineRow";
import { useRowReorder } from "@sincpro/web-ui/primitives/table/rowReorder";
import type { useRowWindow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { HEADER_TEXT } from "@sincpro/web-ui/primitives/table/Table";
import type { ReactNode } from "react";

/** The lines as a table. */
export function LineGrid<T>({
  table,
  lines,
  view,
  order,
  isEditable,
}: {
  table: EditableTableProps<T>;
  lines: DrawnLines<T>;
  view: ReturnType<typeof useRowWindow>;
  order: readonly string[];
  isEditable: boolean;
}) {
  const { rows, columns, getRowId, bands, totals, onRemove, onReorder } = table;
  const copy = useUiCopy();
  const padding = useCellPadding();
  /* The row's move — `useRowReorder`, shared with `DataTable`. Off while grouped: the piles
     decide the order. */
  const reorder = useRowReorder({
    order,
    onReorder,
    enabled: table.grouping === undefined,
  });
  /* Every cell of a row, the grip and the trash. */
  const width = columns.length + (onRemove === undefined ? 0 : 1) + (reorder.on ? 1 : 0);

  const drawEntry = (index: number) => {
    const entry = lines.entries[index];
    if (entry === undefined) return null;
    const windowed = view.windowed(index);
    const key = entryKey(entry, getRowId);
    if (entry.kind === "pile") {
      return (
        <PileBand
          key={key}
          pile={entry.pile}
          columns={columns}
          totalOf={pileTotals(entry, table.groupTotal)}
          hasGrip={reorder.on}
          isRemovable={onRemove !== undefined}
          windowed={windowed}
        />
      );
    }
    const { row } = entry;
    const state = lines.stateOf(row);
    const write = lines.writerOf(state);
    const kind = lines.bandOf(row);
    const place = {
      /* Only the row holding the tab stop offers its grip to `Tab`; the others are reached with
         the arrows first. */
      grip: reorder.on
        ? reorder.grip(state.id, { tabbable: !isEditable || state.isTabStop })
        : undefined,
      landing: reorder.line(state.id),
      windowed,
    };
    if (kind !== null && bands !== undefined) {
      return (
        <BandRow
          key={key}
          {...state}
          {...place}
          band={bandContent(row, kind, bands, write)}
          {...bandFigures(row, columns, bands, lines.sections?.get(state.id) ?? null)}
        />
      );
    }
    return (
      <LineRow
        key={key}
        {...state}
        {...place}
        cells={lineCells(row, columns, table.cellState, write)}
        flag={table.flag?.(row) ?? null}
      />
    );
  };

  return (
    <table
      data-ui="table"
      className="w-full border-separate border-spacing-0 text-left"
      /* Windowed, the table says how many rows it really has: the header, every row
         drawn or not, and the footer. */
      aria-rowcount={
        view.on ? 1 + lines.entries.length + (totals === undefined ? 0 : 1) : undefined
      }
    >
      <GridHead
        columns={columns}
        places={lines.places}
        hasGrip={reorder.on}
        hasTrash={onRemove !== undefined}
        rowIndex={view.on ? 1 : undefined}
      />
      <tbody ref={view.body.ref} {...reorder.body}>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={width} className={`text-meta text-muted italic ${padding}`}>
              {table.empty ?? copy.editable.empty}
            </td>
          </tr>
        ) : (
          /* What is not drawn is a spacer of its height: the rows above the window before the
             first, and the gap before a row kept only because it holds the focus. */
          view.rows.flatMap((slot, at) => [
            view.pad(view.rows[at - 1]?.end ?? 0, slot.start, width, `gap:${slot.index}`),
            drawEntry(slot.index),
          ])
        )}
        {rows.length === 0 ? null : view.tail(width)}
      </tbody>
      {totals === undefined ? null : (
        <GridFoot
          columns={columns}
          totals={totals}
          hasGrip={reorder.on}
          hasTrash={onRemove !== undefined}
        />
      )}
    </table>
  );
}

function GridHead<T>({
  columns,
  places,
  hasGrip,
  hasTrash,
  rowIndex,
}: {
  columns: readonly EditColumn<T>[];
  places: readonly StackPlace[];
  hasGrip: boolean;
  hasTrash: boolean;
  rowIndex: number | undefined;
}) {
  const padding = useCellPadding();
  const bare = <td className="w-0 border-b border-line-strong" />;
  return (
    <thead className="sticky z-10 bg-ui-table-head" style={stickyTop} data-ui="table.head">
      <tr aria-rowindex={rowIndex}>
        {hasGrip ? bare : null}
        {columns.map(({ id, header, width, numeric, edit }, at) => {
          /* A column of buttons has no header: its top is a cell, not an empty one. */
          if (header === "")
            return <td key={id} className="w-0 border-b border-line-strong" />;
          /* A column of figures takes its figures' width (`w-0` in an auto table is «as narrow
             as its content») and the text takes the rest: the product name was cut while
             «Cantidad» had room for ten digits. The title column — the card's title on a phone —
             keeps its least: a name cut with «…» asks for no width of its own. So does one whose
             figures are written: with no line yet, its content is the header alone. */
          const written = numeric === true && edit !== undefined;
          const fit =
            width !== undefined
              ? ""
              : mergeClasses(
                  numeric === true ? "w-0" : "",
                  written ? "min-w-(--size-cell-figure)" : "",
                  places[at] === "title" ? "min-w-(--size-cell-title)" : "",
                );
          return (
            <th
              key={id}
              scope="col"
              style={width === undefined ? undefined : { width }}
              className={`border-b border-line-strong ${HEADER_TEXT} ${padding} ${
                numeric === true ? "text-right" : "text-left"
              } ${fit}`}
            >
              {header}
            </th>
          );
        })}
        {hasTrash ? bare : null}
      </tr>
    </thead>
  );
}

function GridFoot<T>({
  columns,
  totals,
  hasGrip,
  hasTrash,
}: {
  columns: readonly EditColumn<T>[];
  totals: readonly (ReactNode | null)[];
  hasGrip: boolean;
  hasTrash: boolean;
}) {
  const padding = useCellPadding();
  return (
    <tfoot>
      <tr>
        {hasGrip ? <td className="border-t border-line-strong" /> : null}
        {columns.map((column, at) => (
          <td
            key={column.id}
            className={`border-t border-line-strong text-meta font-semibold text-ink ${padding} ${
              column.numeric === true ? "text-right tabular-nums" : ""
            }`}
          >
            {totals[at] ?? null}
          </td>
        ))}
        {hasTrash ? <td className="border-t border-line-strong" /> : null}
      </tr>
    </tfoot>
  );
}
