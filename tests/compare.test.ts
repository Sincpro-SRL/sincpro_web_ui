import assert from "node:assert/strict";

import {
  bestKeysOf,
  type CompareField,
  type CompareMatrix,
  fieldDiffers,
  fieldDiffersFrom,
  matrixBestKeys,
  matrixDiffers,
  matrixDiffersFrom,
} from "@sincpro/web-ui";
import { test } from "vitest";

/**
 * Context: a field of the comparison and a line of its matrix ask the same three questions —
 * do they differ, does this one, who wins —. A line of the matrix is a field whose functions
 * already know the line, so the answers are the field's.
 */

type Offer = {
  id: string;
  price: number | null;
  days: number;
  lines: Record<string, number>;
};

const OFFERS: readonly Offer[] = [
  { id: "a", price: 100, days: 3, lines: { cable: 10, tubo: 5 } },
  { id: "b", price: 90, days: 5, lines: { cable: 10, tubo: 4 } },
  { id: "c", price: 90, days: 9, lines: { cable: 10, tubo: 6 } },
  { id: "d", price: null, days: 1, lines: { cable: 10, tubo: 1 } },
];
const keyOf = (offer: Offer) => offer.id;

const price: CompareField<Offer> = {
  id: "price",
  label: "Precio",
  value: (offer) => String(offer.price ?? "—"),
  best: "min",
  amountOf: (offer) => offer.price,
};

test("the best keeps every winner, and one without an amount does not rank", () => {
  assert.deepEqual([...bestKeysOf(price, OFFERS, keyOf)], ["b", "c"]);
  assert.deepEqual([...bestKeysOf({ ...price, best: "max" }, OFFERS, keyOf)], ["a"]);
});

test("`ranked` leaves some out, and `compare` wins over the number", () => {
  const inTime = { ...price, ranked: (offer: Offer) => offer.days < 6 };
  assert.deepEqual([...bestKeysOf(inTime, OFFERS, keyOf)], ["b"]);
  const fastest = { ...price, compare: (one: Offer, other: Offer) => one.days - other.days };
  assert.deepEqual([...bestKeysOf(fastest, OFFERS, keyOf)], ["d"]);
});

test("nobody wins alone", () => {
  assert.equal(bestKeysOf(price, OFFERS.slice(0, 1), keyOf).size, 0);
  assert.equal(bestKeysOf(price, [OFFERS[0]!, OFFERS[3]!], keyOf).size, 0);
});

const lines: CompareMatrix<Offer, string> = {
  rowsOf: () => ["cable", "tubo"],
  rowKey: (row) => row,
  rowLabel: (row) => row,
  cell: (row, offer) => String(offer.lines[row]),
  best: "min",
  amountOf: (row, offer) => offer.lines[row] ?? null,
  ranked: (row, offer) => row !== "tubo" || offer.id !== "d",
};

test("a line of the matrix is told apart and ranked by what a field is", () => {
  assert.equal(matrixDiffers(lines, "cable", OFFERS), false);
  assert.equal(matrixDiffers(lines, "tubo", OFFERS), true);
  assert.equal(matrixDiffersFrom(lines, "tubo", OFFERS[1]!, OFFERS[0]!), true);
  assert.deepEqual([...matrixBestKeys(lines, "tubo", OFFERS, keyOf)], ["b"]);
  assert.deepEqual([...matrixBestKeys(lines, "cable", OFFERS, keyOf)], ["a", "b", "c", "d"]);
  const close: CompareMatrix<Offer, string> = {
    ...lines,
    same: (row, one, other) => Math.abs((one.lines[row] ?? 0) - (other.lines[row] ?? 0)) <= 1,
  };
  assert.equal(matrixDiffersFrom(close, "tubo", OFFERS[1]!, OFFERS[0]!), false);
  assert.equal(matrixDiffers(close, "tubo", OFFERS.slice(0, 3)), false);
});

test("and a field differs as its line would", () => {
  assert.equal(fieldDiffers(price, OFFERS), true);
  assert.equal(fieldDiffersFrom(price, OFFERS[2]!, OFFERS[1]!), false);
});
