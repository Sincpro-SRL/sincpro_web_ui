import assert from "node:assert/strict";

import {
  holdsRows,
  openToLevel,
  type TreeLine,
  treeLines,
  treeRows,
} from "@sincpro/web-ui/primitives/table/treeRows";
import { test } from "vitest";

type Row = { id: string; parts?: readonly Row[] };

const rows: readonly Row[] = [
  { id: "a", parts: [{ id: "a1" }, { id: "a2", parts: [{ id: "a2x" }] }] },
  { id: "b", parts: [] },
  { id: "c" },
];
const childrenOf = (row: Row) => row.parts;
const keyOf = (row: Row) => row.id;
const same = (level: readonly Row[]) => level;
const said = (line: TreeLine<Row>) =>
  line.kind === "row"
    ? `${"-".repeat(line.depth)}${line.row.id}`
    : `${"-".repeat(line.depth)}${line.kind}:${line.of.id}`;

test("closed, a tree is its first level", () => {
  assert.deepEqual(treeLines(rows, { childrenOf }, () => false, same).map(said), [
    "a",
    "b",
    "c",
  ]);
});

test("open, what hangs reads right below its parent, at its depth", () => {
  assert.deepEqual(treeLines(rows, { childrenOf }, () => true, same).map(said), [
    "a",
    "-a1",
    "-a2",
    "--a2x",
    "b",
    "c",
  ]);
});

test("a row with an empty list holds nothing: it offers no arrow", () => {
  assert.equal(holdsRows({ childrenOf }, rows[0]!), true);
  assert.equal(holdsRows({ childrenOf }, rows[1]!), false);
  assert.equal(holdsRows({ childrenOf }, rows[2]!), false);
});

test("a row that holds others not read yet opens and says it is reading", () => {
  const tree = { childrenOf, hasChildren: (row: Row) => row.id === "c" };
  assert.deepEqual(treeLines(rows, tree, (row) => row.id === "c", same).map(said), [
    "a",
    "b",
    "c",
    "-reading:c",
  ]);
});

test("a level that came in pages ends with the ones that are missing", () => {
  const lines = treeLines(
    rows,
    { childrenOf, countOf: (row) => (row.id === "a" ? 7 : undefined) },
    (row) => row.id === "a",
    same,
  );
  assert.deepEqual(lines.map(said), ["a", "-a1", "-a2", "-more:a", "b", "c"]);
  const more = lines[3]!;
  assert.ok(more.kind === "more" && more.shown === 2 && more.count === 7);
});

test("an order moves the rows inside their level, never away from their parent", () => {
  const backwards = (level: readonly Row[]) => [...level].reverse();
  assert.deepEqual(treeLines(rows, { childrenOf }, () => true, backwards).map(said), [
    "c",
    "b",
    "a",
    "-a2",
    "--a2x",
    "-a1",
  ]);
});

test("opening to a level counts the levels that are SEEN", () => {
  assert.deepEqual([...openToLevel(rows, keyOf, childrenOf, 1)], []);
  assert.deepEqual([...openToLevel(rows, keyOf, childrenOf, 2)], ["a"]);
  assert.deepEqual([...openToLevel(rows, keyOf, childrenOf)], ["a", "a2"]);
});

test("choosing all reaches every row in hand, open or not", () => {
  assert.deepEqual(treeRows(rows, childrenOf).map(keyOf), ["a", "a1", "a2", "a2x", "b", "c"]);
});
