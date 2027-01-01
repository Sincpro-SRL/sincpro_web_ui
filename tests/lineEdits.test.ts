import assert from "node:assert/strict";

import { lineEdits } from "@sincpro/web-ui";
import { test } from "vitest";

type Line = { id: string; quantity: number };
const line = (id: string, quantity = 1): Line => ({ id, quantity });

/** An owner that only keeps the list, as `useState` does. */
function owner(...ids: string[]) {
  let lines: readonly Line[] = ids.map((id) => line(id));
  const edits = lineEdits<Line>(
    (change) => (lines = change(lines)),
    (one) => one.id,
  );
  return { edits, ids: () => lines.map((one) => one.id).join(""), lines: () => lines };
}

test("each gesture writes the list", () => {
  const { edits, ids, lines } = owner("a", "b", "c");
  edits.onChange("b", line("b", 5));
  assert.equal(lines()[1]!.quantity, 5);
  edits.onAdd(line("d"));
  assert.equal(ids(), "abcd");
  edits.onRemove("b");
  assert.equal(ids(), "acd");
  edits.onRestore(line("b", 5), 1);
  assert.equal(ids(), "abcd");
});

test("a line moves in front of another, or to the end", () => {
  const { edits, ids } = owner("a", "b", "c");
  edits.onReorder("c", "a");
  assert.equal(ids(), "cab");
  edits.onReorder("c", null);
  assert.equal(ids(), "abc");
  /* The one it was dropped on left meanwhile: to the end, never lost. */
  edits.onReorder("a", "gone");
  assert.equal(ids(), "bca");
  edits.onReorder("gone", "a");
  assert.equal(ids(), "bca");
});

test("«Undo» pressed after everything was discarded does not put the line twice", () => {
  const { edits, ids } = owner("a", "b");
  // The record took its lines back: the one that left is there again.
  edits.onRestore(line("a"), 0);
  assert.equal(ids(), "ab");
});

test("«Undo» pressed late keeps what was typed since the line left", () => {
  const { edits, lines } = owner("a", "b");
  /* The handlers of the render that drew the notice are the ones it calls, seconds after. */
  const { onRestore } = edits;
  edits.onRemove("a");
  edits.onChange("b", line("b", 9));
  onRestore(line("a"), 0);
  assert.deepEqual(lines(), [line("a"), line("b", 9)]);
});
