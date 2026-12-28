"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { bareCell } from "@sincpro/web-ui/primitives/table/bareCell";
import {
  aggregateLabel,
  aggregateOf,
  type DataColumn,
} from "@sincpro/web-ui/primitives/table/dataColumn";
import type { ColumnPlaces } from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { useMemo } from "react";

const FOOT_CELL = "border-t border-line-strong";
const FOOT_PINNED = "sticky z-1 bg-ground";

/**
 * What every column that declared an aggregate adds up to over the whole table.
 *
 * Context: it stays at the bottom while the rows scroll. In a four-hundred-row table, a total you
 * have to scroll to is a total nobody sees.
 */
export function TotalsRow<T extends object>({
  rows,
  columns,
  places,
  hasActions,
  rowIndex,
}: {
  rows: readonly T[];
  columns: readonly DataColumn<T>[];
  places: ColumnPlaces;
  /** A row has one more cell after its last column: its actions. */
  hasActions: boolean;
  rowIndex: number | undefined;
}) {
  const copy = useUiCopy();
  const totals = useMemo(
    () => columns.map((column) => aggregateOf(column, rows)),
    [columns, rows],
  );
  return (
    <tfoot className="sticky bottom-0 z-10 bg-ground">
      <tr aria-rowindex={rowIndex}>
        {places.lead.map((place, at) => (
          <td key={at} {...bareCell(FOOT_CELL, place, FOOT_PINNED)} />
        ))}
        {columns.map((column, index) => {
          const total = totals[index] ?? null;
          return (
            <td
              key={column.id}
              {...bareCell(
                mergeClasses(
                  "px-3 py-1.5 text-meta font-semibold text-ink",
                  FOOT_CELL,
                  column.numeric === true && "text-right tabular-nums",
                ),
                places.columns[index],
                FOOT_PINNED,
              )}
            >
              {/* The label goes in the FIRST column and not in a separate
                  row: a footer that does not say what it is about is five
                  loose numbers. */}
              {total !== null ? (
                aggregateLabel(copy, column, total)
              ) : index === 0 ? (
                <span className="text-muted">
                  {numberFormat(copy.locale).format(rows.length)}{" "}
                  {rows.length === 1 ? copy.table.row : copy.table.rows}
                </span>
              ) : null}
            </td>
          );
        })}
        {hasActions ? <td className={FOOT_CELL} /> : null}
      </tr>
    </tfoot>
  );
}
