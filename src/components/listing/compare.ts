/**
 * COMPARE — which chosen records differ, and which value is the best when the application
 * said how to read it.
 *
 * Context: the component marks a difference and a best value; it does not decide what
 * «better» means. Price, lead time and currency belong to the application. Pure, without
 * `"use client"`, so a test and a server formatter can call it.
 */

import { extremesOf } from "@sincpro/web-ui/foundations/extremes";
import type { ReactNode } from "react";

export type CompareBest = "min" | "max";

export type CompareField<T> = {
  /** Below the field name. Receives only the complete, bounded comparison. */
  summary?: (items: readonly T[]) => ReactNode;
  /** Beside a non-reference value, for a delta or a field-specific diff. */
  difference?: (item: T, reference: T) => ReactNode;
  ranked?: (item: T) => boolean;
  numeric?: boolean;
  id: string;
  label: string;
  /** The text two records are compared by. Already formatted by the application. */
  value: (item: T) => string;
  /** What the cell draws — a tag, a price, a widget of the application's. Defaults to
   *  `value`. Difference and «best» still read `value`, `same` and `compare`. */
  render?: (item: T) => ReactNode;
  /** Whether two records hold the same datum. Without it, the shown `value` strings
   *  are compared — two amounts that format alike then look equal. */
  same?: (one: T, other: T) => boolean;
  /** Data to data: negative when `a` is better than `b`, positive when `b` is better, 0
   *  when they rank the same. Without it, `best` and `amountOf` rank by a number. */
  compare?: (one: T, other: T) => number;
  /** How to rank the values. Without it, only differences are marked. */
  best?: CompareBest;
  /** The number behind `value`, when `best` is set. */
  amountOf?: (item: T) => number | null;
};

/** Two records differ on a field when `same` says so, or when the shown values are not
 *  the same string. */
export function fieldDiffers<T>(field: CompareField<T>, items: readonly T[]): boolean {
  if (items.length < 2) return false;
  const first = items[0]!;
  if (field.same !== undefined) return items.some((item) => !field.same!(first, item));
  const shown = field.value(first);
  return items.some((item) => field.value(item) !== shown);
}

/** Whether this record's field differs from the reference. */
export function fieldDiffersFrom<T>(field: CompareField<T>, item: T, reference: T): boolean {
  if (field.same !== undefined) return !field.same(item, reference);
  return field.value(item) !== field.value(reference);
}

/** The keys of the records that win the ranking. Ties keep every winner. Empty when the
 *  field declared no ranking, or when no amount could be read. `compare` wins over
 *  `best`/`amountOf`: it is the data-to-data function. */
export function bestKeysOf<T>(
  { ranked, compare, best, amountOf }: CompareField<T>,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  const pool = ranked === undefined ? items : items.filter((item) => ranked(item));
  if (pool.length < 2) return new Set();
  if (compare !== undefined)
    return new Set(
      pool.filter((item) => pool.every((other) => compare(item, other) <= 0)).map(keyOf),
    );
  if (best === undefined || amountOf === undefined) return new Set();
  const amounts = pool.flatMap((item) => {
    const amount = amountOf(item);
    return amount === null || Number.isNaN(amount) ? [] : [{ key: keyOf(item), amount }];
  });
  const extremes = extremesOf(amounts.map((one) => one.amount));
  if (extremes === null || amounts.length < 2) return new Set();
  const target = best === "min" ? extremes.least : extremes.most;
  return new Set(amounts.filter((one) => one.amount === target).map((one) => one.key));
}

/** Chosen records, in the order of the set. Selection is the list's; compare only reads it. */
export function chosenOf<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  selection: { has: (id: string) => boolean } | undefined,
): T[] {
  if (selection === undefined) return [];
  return items.filter((item) => selection.has(keyOf(item)));
}

export type CompareMatrix<T, Row> = {
  rowsOf: (items: readonly T[]) => readonly Row[];
  /** The same complete selection and reference as the record fields. */
  summary?: (row: Row, items: readonly T[]) => ReactNode;
  difference?: (row: Row, item: T, reference: T) => ReactNode;
  numeric?: boolean;
  rowKey: (row: Row) => string;
  rowLabel: (row: Row) => string;
  cell: (row: Row, item: T) => string;
  /** What the cell draws. Defaults to `cell`. */
  render?: (row: Row, item: T) => ReactNode;
  /** Whether two records hold the same datum on this line. Without it, `cell` strings. */
  same?: (row: Row, one: T, other: T) => boolean;
  /** Data to data on this line. Same sign as `CompareField.compare`. */
  compare?: (row: Row, one: T, other: T) => number;
  /** Whether this record takes part in the ranking of this line. Default: every record. */
  ranked?: (row: Row, item: T) => boolean;
  best?: CompareBest;
  amountOf?: (row: Row, item: T) => number | null;
};

/** One line of the matrix, as a field of the comparison: its functions already know the line, so
 *  a line is told apart, ranked and drawn by what a field is. */
export function matrixFieldOf<T, Row>(
  matrix: CompareMatrix<T, Row>,
  row: Row,
): CompareField<T> {
  const { summary, difference, render, same, compare, ranked, amountOf } = matrix;
  return {
    id: matrix.rowKey(row),
    label: matrix.rowLabel(row),
    numeric: matrix.numeric,
    best: matrix.best,
    value: (item) => matrix.cell(row, item),
    summary: summary && ((items) => summary(row, items)),
    difference: difference && ((item, reference) => difference(row, item, reference)),
    render: render && ((item) => render(row, item)),
    same: same && ((one, other) => same(row, one, other)),
    compare: compare && ((one, other) => compare(row, one, other)),
    ranked: ranked && ((item) => ranked(row, item)),
    amountOf: amountOf && ((item) => amountOf(row, item)),
  };
}

/** `fieldDiffers`, for a line of the matrix. */
export function matrixDiffers<T, Row>(
  matrix: CompareMatrix<T, Row>,
  row: Row,
  items: readonly T[],
): boolean {
  return fieldDiffers(matrixFieldOf(matrix, row), items);
}

/** `fieldDiffersFrom`, for a line of the matrix. */
export function matrixDiffersFrom<T, Row>(
  matrix: CompareMatrix<T, Row>,
  row: Row,
  item: T,
  reference: T,
): boolean {
  return fieldDiffersFrom(matrixFieldOf(matrix, row), item, reference);
}

/** `bestKeysOf`, for a line of the matrix. */
export function matrixBestKeys<T, Row>(
  matrix: CompareMatrix<T, Row>,
  row: Row,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  return bestKeysOf(matrixFieldOf(matrix, row), items, keyOf);
}
