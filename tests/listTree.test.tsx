import assert from "node:assert/strict";

import { List } from "@sincpro/web-ui/views/list/List";
import { readList, readOnlyList } from "@sincpro/web-ui/views/list/listTree";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { Images } from "lucide-react";
import { test } from "vitest";

/**
 * LO QUE DICE EL ÁRBOL DE UNA LISTA, leído sin dibujarla: su barra, las caras que ofrece y en
 * qué orden, y qué queda de ella cuando es sólo para leer.
 */

type Invoice = { id: string; customer: string; total: number };
const INVOICE: Invoice = { id: "a", customer: "Distribuidora Andina", total: 40 };
const COLUMNS = [
  {
    id: "customer",
    header: "cliente",
    value: (one: Invoice) => one.customer,
    edit: { render: () => null },
  },
];

test("las caras que hay son las escritas, en el orden en que se escribieron", () => {
  const tree = readList<Invoice>(
    <>
      <List.Table<Invoice> columns={COLUMNS} totals />
      <List.Present<Invoice> id="gallery" label="Galería" icon={Images}>
        {() => null}
      </List.Present>
      <List.Map<Invoice>>{() => null}</List.Map>
      <List.Rows<Invoice>
        row={(one) => ({ name: one.customer })}
        header={{ name: "cliente" }}
      />
    </>,
  );
  assert.deepEqual(tree.presents, ["table", "gallery", "map", "rows"]);
  assert.deepEqual(
    tree.faces?.map((face) => face.id),
    ["gallery", "map"],
  );
  assert.equal(tree.totals, true);
  assert.equal(tree.row(INVOICE).name, "Distribuidora Andina");
  assert.equal(tree.rowHeader?.name, "cliente");
});

test("la barra, lo que va debajo de ella y lo que nadie previó", () => {
  const tree = readList<Invoice>(
    <>
      <List.Bar>
        <List.Identity title="Facturas" />
        <List.Search>buscar</List.Search>
      </List.Bar>
      <List.Filters>borrador</List.Filters>
      <p>suelto</p>
    </>,
  );
  assert.equal(tree.identity?.title, "Facturas");
  assert.equal(tree.search, "buscar");
  assert.equal(tree.filters, "borrador");
  assert.equal(tree.pagination, undefined);
  assert.equal([tree.children].flat().length, 1);
});

test("una cara propia no puede llamarse como una del paquete, ni repetirse", () => {
  const face = (id: string, key: string) => (
    <List.Present<Invoice> key={key} id={id} label={id} icon={Images}>
      {() => null}
    </List.Present>
  );
  assert.throws(() => readList<Invoice>(face("table", "1")), /«table» is already/);
  assert.throws(() => readList<Invoice>([face("mine", "1"), face("mine", "2")]), /«mine»/);
  /* Lo que todo objeto tiene no es una cara. */
  assert.deepEqual(readList<Invoice>(face("toString", "1")).presents, ["toString"]);
});

test("lo que se hace a una fila es del conjunto: las filas usan las de la tabla", () => {
  const cancel = { id: "cancel", label: "Anular", icon: Images, onSelect: () => {} };
  const send = { ...cancel, id: "send" };
  const rows = (
    <List.Rows<Invoice>
      key="rows"
      row={(one) => ({ name: one.customer })}
      rowActions={() => [send]}
    />
  );
  const table = (
    <List.Table<Invoice> key="table" columns={COLUMNS} rowActions={() => [cancel]} />
  );
  assert.equal(readList<Invoice>(rows).rowActions?.(INVOICE)[0]?.id, "send");
  assert.equal(readList<Invoice>([rows, table]).rowActions?.(INVOICE)[0]?.id, "cancel");
});

test("para leer: no abre, no elige, no crea, no mueve y ninguna celda se edita", () => {
  const ignore = () => {};
  const list: ListViewProps<Invoice> = {
    items: [INVOICE],
    keyOf: (one) => one.id,
    row: (one) => ({ name: one.customer, meta: "40", actions: "Anular" }),
    columns: COLUMNS,
    onOpen: ignore,
    onPeek: ignore,
    onChoose: ignore,
    onOpenIn: ignore,
    openTargets: ["side"],
    onReorder: ignore,
    rowActions: () => [],
    selection: { has: () => false, toggle: ignore, clear: ignore, count: 0 },
    dock: { actions: [] },
    create: {
      draft: null,
      onStart: ignore,
      onChange: ignore,
      onCommit: ignore,
      onCancel: ignore,
    },
  };
  const read = readOnlyList(list);
  const acts = Object.entries(read).filter(([, value]) => typeof value === "function");
  assert.deepEqual(acts.map(([name]) => name).sort(), ["keyOf", "row"]);
  assert.deepEqual(
    [read.selection, read.dock, read.create, read.openTargets],
    [undefined, undefined, undefined, undefined],
  );
  assert.equal(read.columns?.[0]?.edit, undefined);
  assert.deepEqual(
    { ...read.row(INVOICE) },
    {
      name: "Distribuidora Andina",
      meta: "40",
      actions: undefined,
    },
  );
});
