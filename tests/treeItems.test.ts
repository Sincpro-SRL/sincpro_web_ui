import assert from "node:assert/strict";

import type { TreeItem } from "@sincpro/web-ui";
import { searchTree, treePath } from "@sincpro/web-ui/primitives/tree/treeItems";
import { test } from "vitest";

const items: readonly TreeItem[] = [
  {
    id: "1",
    label: "Activo",
    disabled: true,
    children: [
      { id: "1.1", label: "Caja" },
      {
        id: "1.2",
        label: "Vehículos",
        children: [
          { id: "1.2.1", label: "Camiones" },
          { id: "1.2.2", label: "Otros" },
        ],
      },
    ],
  },
  { id: "2", label: "Otros" },
];
const ids = (level: readonly TreeItem[]): unknown[] =>
  level.map((one) => (one.children === undefined ? one.id : [one.id, ...ids(one.children)]));

test("the path of a record goes from the first level down to it", () => {
  assert.deepEqual(
    treePath(items, "1.2.2").map((one) => one.label),
    ["Activo", "Vehículos", "Otros"],
  );
  assert.deepEqual(treePath(items, "gone"), []);
});

test("what is found reads under its groups, and those open", () => {
  const found = searchTree(items, "otros", "es-BO");
  assert.deepEqual(ids(found.items), [["1", ["1.2", "1.2.2"]], "2"]);
  assert.deepEqual([...found.open].sort(), ["1", "1.2"]);
  assert.equal(found.first?.id, "1.2.2");
});

test("without accents, and a group found keeps what it holds, folded", () => {
  const found = searchTree(items, "VEHICULO", "es-BO");
  assert.deepEqual(ids(found.items), [["1", ["1.2", "1.2.1", "1.2.2"]]]);
  assert.deepEqual(found.open, ["1"]);
});

test("a group that only totals is found but never the first to take", () => {
  assert.equal(searchTree(items, "activo", "es-BO").first, undefined);
  assert.equal(searchTree(items, "nada", "es-BO").items.length, 0);
});
