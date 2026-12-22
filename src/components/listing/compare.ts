/**
 * COMPARE — which chosen records differ, and which value is the best when the application
 * said how to read it.
 *
 * Context: the component marks a difference and a best value; it does not decide what
 * «better» means. Price, lead time and currency belong to the application. Pure, without
 * `"use client"`, so a test and a server formatter can call it.
 */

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
  same?: (a: T, b: T) => boolean;
  /** Data to data: negative when `a` is better than `b`, positive when `b` is better, 0
   *  when they rank the same. Without it, `best` and `amountOf` rank by a number. */
  compare?: (a: T, b: T) => number;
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
  field: CompareField<T>,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  if (field.ranked) items = items.filter(field.ranked);
  if (items.length < 2) return new Set();
  if (field.compare !== undefined) {
    return new Set(
      items
        .filter((item) => items.every((other) => field.compare!(item, other) <= 0))
        .map(keyOf),
    );
  }
  if (field.best === undefined || field.amountOf === undefined) return new Set();
  const ranked: { key: string; amount: number }[] = [];
  for (const item of items) {
    const amount = field.amountOf(item);
    if (amount === null || Number.isNaN(amount)) continue;
    ranked.push({ key: keyOf(item), amount });
  }
  if (ranked.length < 2) return new Set();
  const target =
    field.best === "min"
      ? Math.min(...ranked.map((one) => one.amount))
      : Math.max(...ranked.map((one) => one.amount));
  return new Set(ranked.filter((one) => one.amount === target).map((one) => one.key));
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

export type CompareMatrix<T, R> = {
  rowsOf: (items: readonly T[]) => readonly R[];
  /** The same complete selection and reference as the record fields. */
  summary?: (row: R, items: readonly T[]) => ReactNode;
  difference?: (row: R, item: T, reference: T) => ReactNode;
  numeric?: boolean;
  rowKey: (row: R) => string;
  rowLabel: (row: R) => string;
  cell: (row: R, item: T) => string;
  /** What the cell draws. Defaults to `cell`. */
  render?: (row: R, item: T) => ReactNode;
  /** Whether two records hold the same datum on this line. Without it, `cell` strings. */
  same?: (row: R, a: T, b: T) => boolean;
  /** Data to data on this line. Same sign as `CompareField.compare`. */
  compare?: (row: R, a: T, b: T) => number;
  /** Whether this record takes part in the ranking of this line. Default: every record. */
  ranked?: (row: R, item: T) => boolean;
  best?: CompareBest;
  amountOf?: (row: R, item: T) => number | null;
};

export function matrixDiffers<T, R>(
  matrix: CompareMatrix<T, R>,
  row: R,
  items: readonly T[],
): boolean {
  if (items.length < 2) return false;
  const first = items[0]!;
  if (matrix.same !== undefined) {
    return items.some((item) => !matrix.same!(row, first, item));
  }
  const shown = matrix.cell(row, first);
  return items.some((item) => matrix.cell(row, item) !== shown);
}

export function matrixDiffersFrom<T, R>(
  matrix: CompareMatrix<T, R>,
  row: R,
  item: T,
  reference: T,
): boolean {
  if (matrix.same !== undefined) return !matrix.same(row, item, reference);
  return matrix.cell(row, item) !== matrix.cell(row, reference);
}

export function matrixBestKeys<T, R>(
  matrix: CompareMatrix<T, R>,
  row: R,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  const pool =
    matrix.ranked === undefined ? items : items.filter((item) => matrix.ranked!(row, item));
  if (pool.length < 2) return new Set();
  if (matrix.compare !== undefined) {
    return new Set(
      pool
        .filter((item) => pool.every((other) => matrix.compare!(row, item, other) <= 0))
        .map(keyOf),
    );
  }
  if (matrix.best === undefined || matrix.amountOf === undefined) return new Set();
  const ranked: { key: string; amount: number }[] = [];
  for (const item of pool) {
    const amount = matrix.amountOf(row, item);
    if (amount === null || Number.isNaN(amount)) continue;
    ranked.push({ key: keyOf(item), amount });
  }
  if (ranked.length < 2) return new Set();
  const target =
    matrix.best === "min"
      ? Math.min(...ranked.map((one) => one.amount))
      : Math.max(...ranked.map((one) => one.amount));
  return new Set(ranked.filter((one) => one.amount === target).map((one) => one.key));
}
