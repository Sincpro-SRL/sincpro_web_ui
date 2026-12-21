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
  id: string;
  label: string;
  /** The text two records are compared by. Already formatted by the application. */
  value: (item: T) => string;
  /** What the cell draws. Defaults to `value`. Difference and «best» still read `value`. */
  render?: (item: T) => ReactNode;
  /** How to rank the values. Without it, only differences are marked. */
  best?: CompareBest;
  /** The number behind `value`, when `best` is set. */
  amountOf?: (item: T) => number | null;
};

/** Two records differ on a field when the shown values are not the same string. */
export function fieldDiffers<T>(field: CompareField<T>, items: readonly T[]): boolean {
  if (items.length < 2) return false;
  const first = field.value(items[0]!);
  return items.some((item) => field.value(item) !== first);
}

/** The keys of the records that hold the best amount. Ties keep every winner. Empty when
 *  the field declared no ranking, or when no amount could be read. */
export function bestKeysOf<T>(
  field: CompareField<T>,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  if (field.best === undefined || field.amountOf === undefined) return new Set();
  const ranked: { key: string; amount: number }[] = [];
  for (const item of items) {
    const amount = field.amountOf(item);
    if (amount === null || Number.isNaN(amount)) continue;
    ranked.push({ key: keyOf(item), amount });
  }
  if (ranked.length === 0) return new Set();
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
  rowKey: (row: R) => string;
  rowLabel: (row: R) => string;
  cell: (row: R, item: T) => string;
  /** What the cell draws. Defaults to `cell`. */
  render?: (row: R, item: T) => ReactNode;
  best?: CompareBest;
  amountOf?: (row: R, item: T) => number | null;
};

export function matrixDiffers<T, R>(
  matrix: CompareMatrix<T, R>,
  row: R,
  items: readonly T[],
): boolean {
  if (items.length < 2) return false;
  const first = matrix.cell(row, items[0]!);
  return items.some((item) => matrix.cell(row, item) !== first);
}

export function matrixBestKeys<T, R>(
  matrix: CompareMatrix<T, R>,
  row: R,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlySet<string> {
  if (matrix.best === undefined || matrix.amountOf === undefined) return new Set();
  const ranked: { key: string; amount: number }[] = [];
  for (const item of items) {
    const amount = matrix.amountOf(row, item);
    if (amount === null || Number.isNaN(amount)) continue;
    ranked.push({ key: keyOf(item), amount });
  }
  if (ranked.length === 0) return new Set();
  const target =
    matrix.best === "min"
      ? Math.min(...ranked.map((one) => one.amount))
      : Math.max(...ranked.map((one) => one.amount));
  return new Set(ranked.filter((one) => one.amount === target).map((one) => one.key));
}
