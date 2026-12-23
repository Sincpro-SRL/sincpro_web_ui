"use client";

import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";

export type MatrixAxis = { id: string; label: string };

export type MatrixProps<T> = {
  /** The accessible name: «Riesgos por probabilidad e impacto». */
  label: string;
  rows: readonly MatrixAxis[];
  columns: readonly MatrixAxis[];
  /** What the row axis is: «Probabilidad». It heads the first column. */
  corner?: string;
  items: readonly T[];
  keyOf: (item: T) => string;
  rowOf: (item: T) => string;
  columnOf: (item: T) => string;
  /** How a record is drawn in its cell: its name, a `Tag`, a control. */
  render: (item: T) => ReactNode;
  /** What the CELL means, whoever is in it: a high risk is red with nobody there. The tone is
   *  never alone — the axes say it too. */
  toneOf?: (row: string, column: string) => Tone | undefined;
  /** Opens a cell with its records. Do not pass it when `render` draws controls. */
  onOpen?: (row: string, column: string, items: readonly T[]) => void;
};

const WASH: Readonly<Record<Tone, string>> = {
  neutral: "",
  info: "bg-info/10",
  good: "bg-good/10",
  warn: "bg-warn/12",
  bad: "bg-bad/10",
  accent: "bg-primary/10",
};

/**
 * Records placed by TWO of their values: risks by likelihood and impact, permissions by module
 * and role, prices by size and colour.
 *
 * Context: it looks like `PivotTable` and answers something else. A pivot FOLDS N records into a
 * figure per cell; a matrix keeps the records, and the place is the message — «which risks are up
 * there?». The axes are given and not taken from the data: an empty high-risk cell has to be
 * drawn, because that nobody is there is the good news.
 *
 * A real `<table>` with headers on both sides, so a screen reader says the two values with each
 * cell. A record whose value is in neither axis is not dropped in silence: it is counted under
 * the table.
 */
export function Matrix<T>({
  label,
  rows,
  columns,
  corner,
  items,
  keyOf,
  rowOf,
  columnOf,
  render,
  toneOf,
  onOpen,
}: MatrixProps<T>) {
  const copy = useUiCopy();
  const inRows = new Set(rows.map((one) => one.id));
  const inColumns = new Set(columns.map((one) => one.id));
  const outside = items.filter(
    (one) => !inRows.has(rowOf(one)) || !inColumns.has(columnOf(one)),
  ).length;
  return (
    <div data-ui="matrix" className="min-w-0 overflow-x-auto">
      <table aria-label={label} className="w-full border-separate border-spacing-1 text-meta">
        <thead>
          <tr>
            {corner === undefined ? (
              <td />
            ) : (
              <th scope="col" className="px-2 py-1 text-left font-medium text-muted">
                {corner}
              </th>
            )}
            {columns.map((one) => (
              <th
                key={one.id}
                scope="col"
                className="px-2 py-1 text-left font-medium text-muted"
              >
                {one.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th
                scope="row"
                className="w-px px-2 py-1 text-left align-top font-medium whitespace-nowrap text-ink"
              >
                {row.label}
              </th>
              {columns.map((column) => {
                const inside = items.filter(
                  (one) => rowOf(one) === row.id && columnOf(one) === column.id,
                );
                const tone = toneOf?.(row.id, column.id) ?? "neutral";
                const drawn = (
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    {inside.map((one) => (
                      <span key={keyOf(one)} className="min-w-0 wrap-anywhere text-ink">
                        {render(one)}
                      </span>
                    ))}
                  </span>
                );
                return (
                  <td
                    key={column.id}
                    data-tone={tone}
                    className={`h-14 rounded-control border border-line p-0 align-top ${WASH[tone]}`}
                  >
                    {onOpen === undefined || inside.length === 0 ? (
                      <div className="p-2">{drawn}</div>
                    ) : (
                      <AriaButton
                        onPress={() => onOpen(row.id, column.id, inside)}
                        className={
                          "block size-full min-h-14 rounded-control p-2 text-left hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                        }
                      >
                        {/* The place first and then what is seen: reached with Tab, a button
                            does not get its headers read. */}
                        <span className="sr-only">
                          {fillCopy(copy.matrix.cell, {
                            row: row.label,
                            column: column.label,
                          })}{" "}
                        </span>
                        {drawn}
                      </AriaButton>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {outside === 0 ? null : (
        <p className="px-2 py-1 text-micro text-warn">
          {fillCopy(copy.matrix.outside, { count: outside })}
        </p>
      )}
    </div>
  );
}
