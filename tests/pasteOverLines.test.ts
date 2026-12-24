import assert from "node:assert/strict";

import { pasteOverLines } from "@sincpro/web-ui/components/lines/lines";
import { test } from "vitest";

type Line = { id: string; kind?: "section"; locked?: boolean };

const shown: readonly Line[] = [
  { id: "1" },
  { id: "s", kind: "section" },
  { id: "2", locked: true },
  { id: "3" },
];
const made = () => {
  let next = 0;
  return () => ({ id: `new${(next += 1)}` });
};
const how = (newLine: (() => Line) | undefined = made()) => ({
  getId: (line: Line) => line.id,
  isLine: (line: Line) => line.kind === undefined,
  canChange: (line: Line) => line.locked !== true,
  newLine,
});
const said = (pasted: ReturnType<typeof pasteOverLines<Line>>) =>
  pasted.map(
    (one) => `${one.kind}:${one.line?.id ?? "-"}:${Object.values(one.cells).join("|")}`,
  );

const columnIds = ["product", "quantity"];

test("from the line in hand down, over the sections, and past the last one new lines", () => {
  const grid = [
    ["a", "1"],
    ["b", "2"],
    ["c", "3"],
    ["d", "4"],
  ];
  assert.deepEqual(said(pasteOverLines(grid, { rowId: "1", columnIds }, shown, how())), [
    "change:1:a|1",
    "refused:2:b|2",
    "change:3:c|3",
    "add:new1:d|4",
  ]);
});

test("a gap in the copied column keeps its line: what follows falls where it was", () => {
  const column = [["10"], [""], ["30"], ["40"], [""], [""]];
  assert.deepEqual(
    said(
      pasteOverLines(column, { rowId: "1", columnIds: ["price"] }, shown, {
        ...how(),
        canChange: () => true,
      }),
    ),
    ["change:1:10", "change:2:", "change:3:30", "add:new1:40"],
  );
});

test("away from any line, every row is a new one", () => {
  assert.deepEqual(
    said(pasteOverLines([["a"], ["b"]], { rowId: null, columnIds }, shown, how())),
    ["add:new1:a", "add:new2:b"],
  );
});

test("where none can be added, what does not fit is said and not lost", () => {
  const nothing = { ...how(), newLine: undefined };
  assert.deepEqual(
    said(pasteOverLines([["a"], ["b"]], { rowId: "3", columnIds }, shown, nothing)),
    ["change:3:a", "refused:-:b"],
  );
});

test("the blank rows a range ends with make no lines, and the cells past the columns are left out", () => {
  const [only, ...rest] = pasteOverLines(
    [
      ["  a ", "1", "extra"],
      ["", " "],
    ],
    { rowId: null, columnIds },
    shown,
    how(),
  );
  assert.deepEqual(only!.cells, { product: "a", quantity: "1" });
  assert.equal(rest.length, 0);
});
