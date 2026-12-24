import assert from "node:assert/strict";

import { isGrid, pastedGrid } from "@sincpro/web-ui";
import { test } from "vitest";

test("a cell with a tab, a line break or quotes stays one cell", () => {
  assert.deepEqual(pastedGrid('a\t"dos\nlíneas"\r\nb\t"dice ""hola"""\r\n'), [
    ["a", "dos\nlíneas"],
    ["b", 'dice "hola"'],
  ]);
});

test("a quote that nobody closes is text, not the rest of the sheet", () => {
  assert.deepEqual(pastedGrid('"tubo\t12\nx\ty'), [
    ['"tubo', "12"],
    ["x", "y"],
  ]);
  assert.equal(isGrid(pastedGrid("una palabra")), false);
  assert.equal(isGrid(pastedGrid("a\tb")), true);
});
