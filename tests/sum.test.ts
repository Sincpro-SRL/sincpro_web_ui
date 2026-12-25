import assert from "node:assert/strict";

import { readSum, sumOpenedBy } from "@sincpro/web-ui/foundations/sum";
import { test } from "vitest";

test("a sum is read with the numbers as the language writes them", () => {
  assert.equal(readSum("1.250,50 * 2", "es-BO"), 2501);
  assert.equal(readSum("1,250.50 * 2", "en"), 2501);
  assert.equal(readSum("1250*1,13", "es-BO"), 1412.5);
  assert.equal(readSum("12 x 24", "es-BO"), 288);
  assert.equal(readSum("100 ÷ 8", "es-BO"), 12.5);
});

test("what multiplies goes first, what is between parentheses before", () => {
  assert.equal(readSum("2 + 3 * 4", "en"), 14);
  assert.equal(readSum("(2 + 3) * 4", "en"), 20);
  assert.equal(readSum("100 - 20 - 5", "en"), 75);
  assert.equal(readSum("100 / 10 / 2", "en"), 5);
  assert.equal(readSum("-5 + 8", "en"), 3);
  assert.equal(readSum("10 * -2", "en"), -20);
});

test("one left half way is worth what it says so far", () => {
  assert.equal(readSum("100 +", "en"), 100);
  assert.equal(readSum("100 * (", "en"), 100);
  assert.equal(readSum("2 * (10 + 5", "en"), 30);
});

test("the cents a machine adds of its own are not in the answer", () => {
  assert.equal(readSum("0,1 + 0,2", "es-BO"), 0.3);
  assert.equal(readSum("1,005 * 1000", "es-BO"), 1005);
});

test("what is no sum says nothing, and nothing is run", () => {
  for (const said of ["", "+", "12 cajas", "10 / 0", "2 (3)", "3) + 1", "alert(1)", "1..2"])
    assert.equal(readSum(said, "es-BO"), null, said);
});

test("a sign goes on from the number in hand; a lone minus is a negative", () => {
  const after = (key: string, written = "1250", isReplaced = false) =>
    sumOpenedBy(key, { written, isReplaced });
  assert.equal(after("*"), "1250*");
  assert.equal(after("-"), "1250-");
  assert.equal(after("("), "(");
  assert.equal(after("="), "");
  assert.equal(after("7"), null);
  assert.equal(after(")"), null);
  // Arrived with Tab the number is all selected: a sign still goes on from it, a minus does not.
  assert.equal(after("*", "1250", true), "1250*");
  assert.equal(after("-", "1250", true), null);
  assert.equal(after("-", ""), null);
  assert.equal(after("*", ""), null);
  // Written before the number, a minus is its sign.
  const before = { written: "5", isReplaced: false, isBefore: true };
  assert.equal(sumOpenedBy("-", before), null);
  assert.equal(sumOpenedBy("*", before), "5*");
});
