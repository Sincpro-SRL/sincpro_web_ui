import assert from "node:assert/strict";

import { type DataColumn, DataTable, List, type Pile, pilesFoot } from "@sincpro/web-ui";
import { sheetFromColumns, sheetRowsOf } from "@sincpro/web-ui/views/list/derive";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: a register grouped by surname has ~800 groups and the server brings the first page
 * of them. Each pile already paged its ROWS («Ver 50 más»); nothing paged the PILES, so the
 * list showed 40 surnames with no way to the other 760 — and the sheet did not even page the
 * rows of a pile. These pin «Ver N grupos más» at the root and inside a parent, in rows, table
 * and sheet, and the sheet's «Ver más» under a short pile (issue #95).
 */

type Person = { id: string; surname: string; city: string };

const COLUMNS: DataColumn<Person>[] = [
  { id: "surname", header: "Surname", value: (p) => p.surname },
  {
    id: "state",
    header: "State",
    value: (p) => p.city,
    tone: () => "warn",
    look: "tag",
  },
];

const person = (id: string, surname: string): Person => ({ id, surname, city: "La Paz" });

const pile = (
  key: string,
  count: number,
  items: Person[],
  extra: Partial<Pile<Person>> = {},
) =>
  ({
    path: [key],
    depth: 0,
    field: "surname",
    key,
    label: key,
    count,
    items,
    piles: [],
    ...extra,
  }) satisfies Pile<Person>;

const ROOT: Pile<Person>[] = [
  pile("Aguilar", 1, [person("a1", "Aguilar")]),
  pile("Alba", 3, [person("b1", "Alba")]),
];

test("a level counts its piles: «more groups» says what one press brings, or what it shows", () => {
  const paging = { pilesCount: 800, morePiles: 50, onMorePiles: () => {} };
  assert.deepEqual(pilesFoot(null, ROOT, paging), { kind: "more", left: 798, next: 50 });
  assert.deepEqual(pilesFoot(null, ROOT, { ...paging, morePiles: false }), {
    kind: "end",
    shown: 2,
    count: 800,
  });
  /* Nobody counted the level, or it holds them all: no foot. */
  assert.equal(pilesFoot(null, ROOT, undefined), null);
  assert.equal(pilesFoot(null, ROOT, { pilesCount: 2 }), null);
});

test("inside a parent, the foot reads the parent's own count of sub-piles", () => {
  const parent = pile("La Paz", 900, [], { piles: ROOT, pilesCount: 120 });
  assert.deepEqual(pilesFoot(parent, ROOT, { onMorePiles: () => {} }), {
    kind: "more",
    left: 118,
  });
  assert.equal(pilesFoot({ ...parent, pilesCount: undefined }, ROOT, undefined), null);
});

test("rows and table offer «Show N more groups» after the last pile, and ask with its parent", () => {
  const asked: (string | null)[] = [];
  const draw = (present: "rows" | "table") =>
    renderToStaticMarkup(
      <List<Person>
        items={ROOT.flatMap((one) => one.items)}
        keyOf={(p) => p.id}
        present={present}
        group={{
          levels: [{ field: "surname" }],
          of: (p) => p.surname,
          piles: ROOT,
          pilesCount: 800,
          morePiles: 50,
          onMorePiles: (parent) => asked.push(parent === null ? null : parent.key),
        }}
      >
        <List.Rows<Person> row={(p) => ({ name: p.surname })} />
        <List.Table<Person> columns={COLUMNS} />
      </List>,
    );
  for (const present of ["rows", "table"] as const) {
    assert.match(draw(present), /Show 50 more groups of 798/, present);
  }
});

test("the table writes a toned state column as a Tag, not as a painted cell", () => {
  const out = renderToStaticMarkup(
    <DataTable<Person> data={ROOT[0]!.items} columns={COLUMNS} getRowId={(p) => p.id} />,
  );
  assert.match(out, /data-ui="tag" data-tone="warn"/);
});

test("the sheet pages the rows of a pile and the piles of a level, as rows of another kind", () => {
  const asked: string[] = [];
  const entries =
    sheetRowsOf(ROOT, () => true, COLUMNS, {
      onMore: (one) => asked.push(`rows:${one.key}`),
      pilesCount: 800,
      onMorePiles: (parent) => asked.push(`piles:${parent?.key ?? "root"}`),
    }) ?? [];
  const feet = entries.flatMap((entry) => (entry.foot === undefined ? [] : [entry.foot]));
  /* «Alba» counts 3 and holds 1: its foot; then the level's 2 of 800. */
  assert.deepEqual(
    feet.map((foot) => [foot.of, foot.foot]),
    [
      ["rows", { kind: "more", left: 2 }],
      ["piles", { kind: "more", left: 798 }],
    ],
  );
  for (const foot of feet) foot.onMore();
  assert.deepEqual(asked, ["rows:Alba", "piles:root"]);
  /* The foot does not take a row number: numbering counts records. */
  assert.deepEqual(
    entries.filter((entry) => entry.item !== undefined).map((entry) => entry.position),
    [1, 2],
  );
});

test("the sheet derived from the columns keeps the tag look", () => {
  const sheet = sheetFromColumns(COLUMNS);
  assert.equal(sheet?.columns.find((column) => column.id === "state")?.look, "tag");
});
