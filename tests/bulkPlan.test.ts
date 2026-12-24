import assert from "node:assert/strict";

import {
  type BulkField,
  isGrid,
  parseAmount,
  pastedGrid,
  planOf,
  readSheet,
} from "@sincpro/web-ui";
import { withCell, withRefusals } from "@sincpro/web-ui/components/bulk/plan";
import { test } from "vitest";

/**
 * Context: a mass load that reads a cell wrong writes two hundred wrong prices. Everything that
 * decides what a row would do is plain, so it is pinned here, without a browser.
 */

type Product = { code: string; name: string; price: number };

const RECORDS: Product[] = [
  { code: "SRV-1", name: "Consultoría", price: 350 },
  { code: "SRV-2", name: "Desarrollo", price: 420 },
];

const FIELDS: BulkField<Product>[] = [
  { id: "code", label: "Código", required: true, valueOf: (p) => p.code },
  { id: "name", label: "Producto", required: true, valueOf: (p) => p.name },
  {
    id: "price",
    label: "Precio",
    aliases: ["PVP"],
    required: true,
    valueOf: (p) => p.price,
    parse: (text) => {
      const value = parseAmount(text);
      return value === null ? { error: "no es un número" } : { value };
    },
  },
];

const words = { required: "falta", repeated: "repetido" };
const plan = (text: string) =>
  planOf({
    sheet: readSheet(pastedGrid(text), FIELDS),
    fields: FIELDS,
    keyField: "code",
    records: RECORDS,
    words,
  });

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

test("the columns are read by their heading, in any order, accents and case apart", () => {
  const [row] = plan("PVP\tNota\tcodigo\n380\tx\tSRV-1");
  assert.equal(row?.kind, "changed");
  assert.deepEqual(row?.changes, ["price"]);
});

test("a sheet without headings does not lose its first record", () => {
  assert.deepEqual(
    plan("SRV-1\tConsultoría\t350\nSRV-2\tDesarrollo\t450").map((row) => row.kind),
    ["same", "changed"],
  );
});

test("one wrong cell keeps its row out, and only its row", () => {
  const rows = plan("código\tprecio\nSRV-1\t5OO\nSRV-2\t450");
  assert.deepEqual(
    rows.map((row) => row.kind),
    ["wrong", "changed"],
  );
  assert.equal(rows[0]?.cells["price"]?.error, "no es un número");
});

test("a field the sheet does not bring is not touched; a new record does need it", () => {
  const rows = plan("código\tprecio\nSRV-1\t380\nSRV-9\t100");
  assert.equal(rows[0]?.cells["name"], undefined);
  assert.equal(rows[1]?.kind, "wrong");
  assert.equal(rows[1]?.cells["name"]?.error, "falta");
});

test("the second row of the same record is said, not applied over the first", () => {
  const rows = plan("código\tprecio\nSRV-1\t380\nSRV-1\t390");
  assert.deepEqual(
    rows.map((row) => row.kind),
    ["changed", "wrong"],
  );
  assert.equal(rows[1]?.cells["code"]?.error, "repetido");
});

test("a corrected cell reads the row again, a column the sheet did not have included", () => {
  const sheet = readSheet(pastedGrid("código\tprecio\nSRV-9\t1OO"), FIELDS);
  const fixed = withCell(withCell(sheet, 0, "price", "100"), 0, "name", "Auditoría");
  const [row] = planOf({
    sheet: fixed,
    fields: FIELDS,
    keyField: "code",
    records: RECORDS,
    words,
  });
  assert.equal(row?.kind, "new");
  assert.deepEqual(row?.changes, ["code", "name", "price"]);
});

test("an amount is read as people write it, and never guessed", () => {
  assert.equal(parseAmount("1.234,50"), 1234.5);
  assert.equal(parseAmount("1,234.50"), 1234.5);
  assert.equal(parseAmount("Bs 2.800"), 2800);
  assert.equal(parseAmount("-12,5"), -12.5);
  assert.equal(parseAmount("1234.5", "."), 1234.5);
  assert.equal(parseAmount("350.5"), null);
  assert.equal(parseAmount("5OO"), null);
  assert.equal(parseAmount("1,2,3"), null);
});

test("what the server refused waits in its cell, or beside the row that can be sent again", () => {
  const rows = plan("Código\tPrecio\nSRV-1\t360\nSRV-2\t430");
  const [first, second] = withRefusals(
    rows,
    [
      { index: 0, field: "price", message: "supera el máximo" },
      { index: 1, message: "lista cerrada" },
    ],
    FIELDS,
  );
  assert.equal(first?.kind, "wrong");
  assert.equal(first?.cells["price"]?.error, "supera el máximo");
  assert.equal(second?.kind, "changed");
  assert.equal(second?.refusal, "lista cerrada");
});
