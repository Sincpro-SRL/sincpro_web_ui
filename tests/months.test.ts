import assert from "node:assert/strict";

import {
  daysOfMonths,
  monthIn,
  monthOf,
  partsOfMonth,
  pressMonth,
  quarterOf,
  withinMonths,
} from "@sincpro/web-ui/primitives/date/months";
import { test } from "vitest";

test("a month is written and read back, from a whole date too", () => {
  assert.equal(monthOf(2026, 3), "2026-03");
  assert.deepEqual(partsOfMonth("2026-03"), { year: 2026, month: 3 });
  assert.deepEqual(partsOfMonth("2026-03-31"), { year: 2026, month: 3 });
  assert.equal(monthIn("2026-03-01"), "2026-03");
  for (const wrong of [null, "", "2026", "2026-13", "marzo"]) {
    assert.equal(partsOfMonth(wrong), null);
    assert.equal(monthIn(wrong), null);
  }
});

test("the days of a span reach the last one of its last month, in a leap year too", () => {
  assert.deepEqual(daysOfMonths({ start: "2026-01", end: "2026-02" }), {
    start: "2026-01-01",
    end: "2026-02-28",
  });
  assert.equal(daysOfMonths({ start: "2028-02", end: "2028-02" }).end, "2028-02-29");
  assert.equal(daysOfMonths(quarterOf(2026, 4)).end, "2026-12-31");
  assert.deepEqual(daysOfMonths({ start: "2026-01-01", end: "2026-02-01" }), {
    start: "2026-01-01",
    end: "2026-02-28",
  });
});

test("one press is that month, the next one closes the span in either order", () => {
  const first = pressMonth(null, "2026-05");
  assert.deepEqual(first, { value: { start: "2026-05", end: "2026-05" }, anchor: "2026-05" });
  assert.deepEqual(pressMonth(first.anchor, "2026-02"), {
    value: { start: "2026-02", end: "2026-05" },
    anchor: null,
  });
});

test("a quarter half closed gives what is left of it, and one closed gives nothing", () => {
  assert.deepEqual(withinMonths(quarterOf(2026, 3), undefined, "2026-08"), {
    start: "2026-07",
    end: "2026-08",
  });
  assert.equal(withinMonths(quarterOf(2026, 4), undefined, "2026-08"), null);
});
