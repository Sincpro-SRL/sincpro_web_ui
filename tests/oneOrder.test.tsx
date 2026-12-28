import assert from "node:assert/strict";

import {
  compareBy,
  type DataColumn,
  DataTable,
  List,
  type ListPresent,
  type SortField,
  type SortState,
  SPANISH_COPY,
  UiCopyProvider,
} from "@sincpro/web-ui";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: the order belongs to the SET. The table sorted with its library's rule and every
 * other face with `compareBy`, and the two disagreed: accents after the Z, blanks first or last,
 * «F-10» before or after «F-2», a group's place by how many rows it has. The same list changed
 * its order when a person changed how to look at it. These pin that there is ONE, whoever draws
 * it — and that a set its server put in order is not put in another one here.
 */

type Sale = { id: string; customer: string | null; state: string; total: number };

const sale = (id: string, customer: string | null, state: string, total: number): Sale => ({
  id,
  customer,
  state,
  total,
});

const SALES: Sale[] = [
  sale("F-10", "Zapata", "posted", 10),
  sale("F-2", "ana", "draft", 900),
  sale("F-1", null, "posted", 20),
  sale("F-33", "Álvarez", "paid", 50),
  sale("F-4", "Ñandú", "paid", 60),
  sale("F-5", "Nube", "posted", 30),
  sale("F-6", "Óscar", "draft", 5),
  sale("F-7", "Beto", "posted", 40),
];

const COLUMNS: DataColumn<Sale>[] = [
  { id: "id", header: "Número", value: (row) => row.id },
  { id: "customer", header: "Cliente", value: (row) => row.customer },
  {
    id: "total",
    header: "Total",
    numeric: true,
    aggregate: "sum",
    value: (row) => row.total,
  },
];

const SORTABLE: SortField<Sale>[] = [
  { field: "id", label: "Número", value: (row) => row.id },
  { field: "customer", label: "Cliente", value: (row) => row.customer },
  { field: "total", label: "Total", value: (row) => row.total },
];

const spanish = (node: ReactNode) =>
  renderToStaticMarkup(<UiCopyProvider copy={SPANISH_COPY}>{node}</UiCopyProvider>);

/** The records in the order they are drawn, whatever draws them. */
const drawn = (html: string): string[] => {
  const found = [...html.matchAll(/F-\d+(?=<)/g)].map(([id]) => id);
  return found.filter((id, index) => found.indexOf(id) === index);
};

const table = (
  sort: SortState[],
  extra: Partial<Parameters<typeof DataTable<Sale>>[0]> = {},
) =>
  spanish(
    <DataTable<Sale>
      data={SALES}
      columns={COLUMNS}
      getRowId={(row) => row.id}
      sort={sort}
      {...extra}
    />,
  );

const list = (
  present: ListPresent,
  sort: SortState[],
  extra: Partial<Parameters<typeof List<Sale>>[0]> = {},
) =>
  spanish(
    <List<Sale>
      items={SALES}
      keyOf={(row) => row.id}
      present={present}
      sort={sort}
      sortable={SORTABLE}
      {...extra}
    >
      <List.Rows<Sale> row={(row) => ({ name: row.id })} />
      <List.Table<Sale> columns={COLUMNS} />
    </List>,
  );

const by = (key: string, direction: SortState["direction"] = "asc"): SortState[] => [
  { key, direction },
];

test("texts are put in order as the language does: accents where they belong, blanks last", () => {
  const names = ["F-33", "F-2", "F-7", "F-4", "F-5", "F-6", "F-10", "F-1"];
  const byName = drawn(table(by("customer")));
  /* Álvarez · ana · Beto · … · Zapata · (blank). «Ñ» is a letter of its own in Spanish: after
     every N. */
  assert.deepEqual(byName, ["F-33", "F-2", "F-7", "F-5", "F-4", "F-6", "F-10", "F-1"]);
  assert.deepEqual([...byName].sort(), [...names].sort());
});

test("a blank is last whatever the direction: it is no answer, not the smallest one", () => {
  assert.equal(drawn(table(by("customer", "asc"))).at(-1), "F-1");
  assert.equal(drawn(table(by("customer", "desc"))).at(-1), "F-1");
});

test("a number inside a text counts as a number: F-2 before F-10", () => {
  assert.deepEqual(drawn(table(by("id"))), [
    "F-1",
    "F-2",
    "F-4",
    "F-5",
    "F-6",
    "F-7",
    "F-10",
    "F-33",
  ]);
});

test("every face of a list draws the set in the same order", () => {
  for (const key of ["id", "customer", "total"]) {
    for (const direction of ["asc", "desc"] as const) {
      const sort = by(key, direction);
      assert.deepEqual(
        drawn(list("rows", sort)),
        drawn(list("table", sort)),
        `${key} ${direction}`,
      );
      assert.deepEqual(drawn(list("table", sort)), drawn(table(sort)), `${key} ${direction}`);
    }
  }
});

test("told to put them in order, a list keeps the order a header set in every face", () => {
  /* No `sortable`: only the table's headers sort. The order is the set's all the same. */
  const sort = by("total", "desc");
  const own = { sortable: undefined, sortingMode: "client" } as const;
  assert.deepEqual(drawn(list("rows", sort, own)), drawn(list("table", sort, own)));
});

test("told nothing, a face without headers draws them as they came, and only the table sorts", () => {
  /* They may be a page its server put in order, blanks first: nobody said they are not. */
  const sort = by("customer", "desc");
  assert.deepEqual(
    drawn(list("rows", sort, { sortable: undefined })),
    SALES.map((row) => row.id),
  );
  assert.deepEqual(drawn(list("table", sort, { sortable: undefined })), drawn(table(sort)));
});

test("a column off the screen still puts the set in order", () => {
  const sort = by("customer");
  const without = COLUMNS.map((column) =>
    column.id === "customer" ? { ...column, optional: true, defaultHidden: true } : column,
  );
  const html = spanish(
    <List<Sale>
      items={SALES}
      keyOf={(row) => row.id}
      present="table"
      sort={sort}
      sortable={SORTABLE}
    >
      <List.Table<Sale> columns={without} />
    </List>,
  );
  assert.doesNotMatch(html, /Zapata/, "the column is off");
  assert.deepEqual(drawn(html), drawn(table(sort)));
});

test("a column that cannot be sorted does not sort", () => {
  const fixed = COLUMNS.map((column) =>
    column.id === "total" ? { ...column, sortable: false } : column,
  );
  assert.deepEqual(
    drawn(table(by("total"), { columns: fixed })),
    SALES.map((row) => row.id),
  );
});

/* ── A set its server put in order ──────────────────────────────────── */

test("in the order its server gave, the table draws the arrow and moves no row", () => {
  const html = table(by("customer"), { sortingMode: "server" });
  assert.deepEqual(
    drawn(html),
    SALES.map((row) => row.id),
  );
  assert.match(html, /aria-sort="ascending"/);
});

test("a field declared without a `value` comes in order: the rows are not put in another", () => {
  const sortable: SortField<Sale>[] = [
    { field: "customer", label: "Cliente" },
    { field: "total", label: "Total", value: (row) => row.total },
  ];
  /* Nor by the tie-break alone, which can be read: it would undo the first. */
  for (const sort of [by("customer"), [...by("customer"), ...by("total")]]) {
    assert.deepEqual(
      drawn(list("rows", sort, { sortable })),
      SALES.map((row) => row.id),
    );
  }
});

test("told nothing, the table reads its columns and never what `sortable` says", () => {
  const sort = by("customer");
  const said: SortField<Sale>[][] = [
    [{ field: "customer", label: "Cliente" }],
    [{ field: "customer", label: "Cliente", value: (row) => row.total }],
  ];
  for (const sortable of said) {
    assert.deepEqual(drawn(list("table", sort, { sortable })), drawn(table(sort)));
  }
});

test("a list whose server puts it in order says it once, for every face", () => {
  for (const present of ["rows", "table"] as const) {
    assert.deepEqual(
      drawn(list(present, by("customer"), { sortingMode: "server" })),
      SALES.map((row) => row.id),
      present,
    );
  }
});

/* ── Groups ─────────────────────────────────────────────────────────── */

const STATE: Readonly<Record<string, string>> = {
  posted: "Publicada",
  draft: "Borrador",
  paid: "Pagada",
};

const LEVELS = [
  {
    id: "state",
    label: "Estado",
    keyOf: (row: Sale) => row.state,
    labelOf: (key: string) => STATE[key] ?? key,
  },
];

/** The groups in the order they are drawn. */
const groups = (html: string): string[] =>
  [...html.matchAll(/>(Publicada|Borrador|Pagada)</g)].map(([, label]) => label!);

test("sorted by an amount, the groups go by what each one adds up to", () => {
  /* Draft adds up to 905 with the smallest sale inside; posted to 100; paid to 110. */
  assert.deepEqual(groups(table(by("total", "desc"), { levels: LEVELS })), [
    "Borrador",
    "Pagada",
    "Publicada",
  ]);
  assert.deepEqual(groups(table(by("total", "asc"), { levels: LEVELS })), [
    "Publicada",
    "Pagada",
    "Borrador",
  ]);
});

test("sorted by what does not add up, a group goes where its first row does", () => {
  /* Not by how many rows it holds: Álvarez is paid, ana is a draft, Beto is posted. */
  assert.deepEqual(groups(table(by("customer"), { levels: LEVELS })), [
    "Pagada",
    "Borrador",
    "Publicada",
  ]);
});

test("told to put them in order, a list draws the groups in the same one in every face", () => {
  const group = {
    levels: [{ field: "state" }],
    of: (row: Sale) => row.state,
    label: (key: string) => STATE[key] ?? key,
  };
  for (const sort of [by("total", "desc"), by("total", "asc"), by("customer"), by("id")]) {
    const rows = list("rows", sort, { group, sortingMode: "client" });
    const grid = list("table", sort, { group, sortingMode: "client" });
    assert.deepEqual(groups(rows), groups(grid), JSON.stringify(sort));
    assert.deepEqual(drawn(rows), drawn(grid), JSON.stringify(sort));
  }
});

/* ── The rule itself, which is public ───────────────────────────────── */

test("a yes/no is put in order, the no first; what is not a number is a blank", () => {
  const rows = [
    { id: "yes", on: true as boolean | null, amount: Number.NaN },
    { id: "none", on: null, amount: 3 },
    { id: "no", on: false as boolean | null, amount: 1 },
  ];
  const read = (key: string) => (row: (typeof rows)[number]) =>
    key === "on" ? row.on : row.amount;
  assert.deepEqual(
    [...rows].sort(compareBy(by("on"), read)).map((row) => row.id),
    ["no", "yes", "none"],
  );
  assert.deepEqual(
    [...rows].sort(compareBy(by("amount"), read)).map((row) => row.id),
    ["no", "none", "yes"],
  );
});
