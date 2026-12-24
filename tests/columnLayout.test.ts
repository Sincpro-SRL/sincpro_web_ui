import assert from "node:assert/strict";

import {
  arrangeColumns,
  type ColumnLayout,
  isArranged,
  moveColumn,
  pinColumn,
  resizeColumn,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import { test } from "vitest";

/* A layout is kept for months by whoever saved the view; the columns of the code change under
   it. What it says has to survive that. */

const columns = ["number", "customer", "date", "total"].map((id) => ({ id }));
const ids = (layout: ColumnLayout | undefined, of = columns) =>
  arrangeColumns(of, layout).map((column) => column.id);

test("a layout that moves nothing hands back the same array", () => {
  assert.equal(arrangeColumns(columns, undefined), columns);
  assert.equal(arrangeColumns(columns, {}), columns);
  assert.equal(arrangeColumns(columns, { widths: { total: 120 } }), columns);
  assert.equal(arrangeColumns(columns, { order: columns.map((c) => c.id) }), columns);
});

test("the person's order, with the pinned ones first", () => {
  assert.deepEqual(ids({ order: ["total", "date", "customer", "number"] }), [
    "total",
    "date",
    "customer",
    "number",
  ]);
  assert.deepEqual(ids({ pinned: ["total", "customer"] }), [
    "customer",
    "total",
    "number",
    "date",
  ]);
});

test("a column the saved layout does not know comes after the neighbour it was declared after", () => {
  const saved: ColumnLayout = { order: ["total", "customer", "number"] };
  assert.deepEqual(ids(saved), ["total", "customer", "date", "number"]);
  /* The first of the code, new, stays first. */
  assert.deepEqual(ids(saved, [{ id: "state" }, ...columns]), [
    "state",
    "total",
    "customer",
    "date",
    "number",
  ]);
});

test("a saved id that no longer exists, or is written twice, is ignored", () => {
  assert.deepEqual(ids({ order: ["gone", "total", "total"], pinned: ["gone"] }), [
    "number",
    "customer",
    "date",
    "total",
  ]);
});

test("moving a column says the whole order", () => {
  const moved = moveColumn(columns, undefined, "total", "customer");
  assert.deepEqual(moved.order, ["number", "total", "customer", "date"]);
  assert.deepEqual(moveColumn(columns, moved, "number", null).order, [
    "total",
    "customer",
    "date",
    "number",
  ]);
});

test("a column dropped among the pinned ones is pinned, and one that leaves them is not", () => {
  const layout = pinColumn(pinColumn(undefined, "number", true), "customer", true);
  const inside = moveColumn(columns, layout, "total", "customer");
  assert.deepEqual(ids(inside), ["number", "total", "customer", "date"]);
  assert.ok(inside.pinned?.includes("total"));
  const outside = moveColumn(columns, layout, "customer", "total");
  assert.deepEqual(ids(outside), ["number", "date", "customer", "total"]);
  assert.deepEqual(outside.pinned, ["number"]);
});

test("a pinned column that only changes places with another pinned one stays pinned", () => {
  const layout = pinColumn(pinColumn(undefined, "number", true), "customer", true);
  const after = arrangeColumns(columns, layout)[2]!.id;
  const last = moveColumn(columns, layout, "number", after);
  assert.deepEqual(ids(last).slice(0, 2), ["customer", "number"]);
  assert.deepEqual([...last.pinned!].sort(), ["customer", "number"]);
});

test("a width is whole pixels within what can be read, and null gives it back", () => {
  const wide = resizeColumn({ pinned: ["number"] }, "total", 5000);
  assert.deepEqual(wide, { pinned: ["number"], widths: { total: 960 } });
  assert.equal(resizeColumn(wide, "total", 12.4).widths?.["total"], 48);
  assert.deepEqual(resizeColumn(wide, "total", null).widths, {});
});

test("only what the person changed makes a layout arranged", () => {
  assert.equal(isArranged(undefined), false);
  assert.equal(isArranged({ order: [], pinned: [], widths: {} }), false);
  assert.equal(isArranged({ pinned: ["number"] }), true);
  assert.equal(isArranged({ widths: { total: 90 } }), true);
});
