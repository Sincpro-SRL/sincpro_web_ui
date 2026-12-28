"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  type DrawnLines,
  entryKey,
  pileTotals,
} from "@sincpro/web-ui/primitives/table/drawnLines";
import {
  bandContent,
  cardDetails,
  lineCells,
} from "@sincpro/web-ui/primitives/table/editLine";
import type { LineEntry } from "@sincpro/web-ui/primitives/table/editRules";
import type { EditableTableProps } from "@sincpro/web-ui/primitives/table/editTypes";
import {
  BandCard,
  LineCard,
  PileCard,
  useCardPadding,
} from "@sincpro/web-ui/primitives/table/LineCard";

/** The lines as cards, one under another, and what they add up to. */
export function LineCards<T>({
  table,
  lines,
  opensInForm,
}: {
  table: EditableTableProps<T>;
  lines: DrawnLines<T>;
  opensInForm: boolean;
}) {
  const { rows, columns, getRowId, bands, totals } = table;
  const { places } = lines;
  const copy = useUiCopy();
  const padding = useCardPadding();
  const amounts = columns.filter((_, at) => places[at] === "amount");

  const drawEntry = (entry: LineEntry<T>) => {
    const key = entryKey(entry, getRowId);
    if (entry.kind === "pile") {
      return (
        <PileCard
          key={key}
          pile={entry.pile}
          amounts={amounts}
          totalOf={pileTotals(entry, table.groupTotal)}
        />
      );
    }
    const { row } = entry;
    const state = lines.stateOf(row);
    const write = lines.writerOf(state);
    const kind = lines.bandOf(row);
    if (kind !== null && bands !== undefined) {
      const under = lines.sections?.get(state.id);
      return (
        <BandCard
          key={key}
          {...state}
          band={bandContent(row, kind, bands, write)}
          figures={
            under === undefined
              ? []
              : amounts.map((column) => ({
                  column: column.id,
                  isNumeric: true,
                  content: bands.total?.(column, under) ?? null,
                }))
          }
        />
      );
    }
    const cells = lineCells(row, columns, table.cellState, write);
    return (
      <LineCard
        key={key}
        {...state}
        opensInForm={opensInForm}
        cells={cells}
        places={places}
        details={cardDetails(row, columns, places, cells)}
        flag={table.flag?.(row) ?? null}
      />
    );
  };

  return (
    <>
      <ul data-stacked="" className="flex min-w-0 flex-col px-1">
        {rows.length === 0 ? (
          <li className={`text-meta text-muted italic ${padding}`}>
            {table.empty ?? copy.editable.empty}
          </li>
        ) : (
          lines.entries.map(drawEntry)
        )}
      </ul>
      {totals === undefined ? null : (
        /* The footer's aggregates, one per line with the column's name: under a card
           there is no column to stand under. */
        <dl className={`mx-1 flex flex-col gap-1 border-t border-line-strong ${padding}`}>
          {columns.map((column, at) => {
            const total = totals[at] ?? null;
            if (total === null) return null;
            return (
              <div
                key={column.id}
                className="flex items-baseline justify-between gap-3 text-meta"
              >
                <dt className="text-muted">{column.header}</dt>
                <dd className="font-semibold text-ink tabular-nums">{total}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </>
  );
}
