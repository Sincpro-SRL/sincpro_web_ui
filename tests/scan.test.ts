import assert from "node:assert/strict";

import { scanKeys } from "@sincpro/web-ui/foundations/scan";
import { test } from "vitest";

/** Types `text` with `pace` milliseconds between keys and answers what came out. */
function typed(text: string, pace: number, end = "Enter") {
  const keys = scanKeys();
  let at = 1000;
  const taken = [...text].map((key) => keys.feed(key, (at += pace)).taken);
  return { taken, last: keys.feed(end, (at += pace)) };
}

test("a scanner's keys are a code when its Enter arrives", () => {
  const { taken, last } = typed("7771234567890", 8);
  assert.deepEqual(last, { taken: true, code: "7771234567890" });
  /* Only the first one could still be a person's. */
  assert.deepEqual(taken.slice(0, 3), [false, true, true]);
  assert.equal(typed("LOTE-26/01", 30, "Tab").last.code, "LOTE-26/01");
});

test("a person typing is never a scanner, and keeps their Enter", () => {
  const { taken, last } = typed("cemento", 120);
  assert.ok(taken.every((one) => !one));
  assert.deepEqual(last, { taken: false, code: null });
});

test("two keys pressed together are not a code", () => {
  assert.deepEqual(typed("jk", 10).last, { taken: false, code: null });
});

test("what a person pressed before does not get into the code", () => {
  const keys = scanKeys();
  keys.feed("x", 0);
  let at = 5000;
  for (const key of "A-100") keys.feed(key, (at += 5));
  assert.equal(keys.feed("Enter", at + 5).code, "A-100");
});

test("Shift comes before a capital and is nobody's character", () => {
  const keys = scanKeys();
  let at = 0;
  for (const key of ["Shift", "L", "Shift", "O", "1", "2"]) keys.feed(key, (at += 6));
  assert.equal(keys.feed("Enter", at + 6).code, "LO12");
});
