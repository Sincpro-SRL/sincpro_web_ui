import assert from "node:assert/strict";

import { DataTable, SPANISH_COPY, UiCopyProvider } from "@sincpro/web-ui";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: the records of an entity a person orders by hand are moved in the table that lists
 * them the way the lines of a document are — `EditableTable`'s grip, the same `useRowReorder`.
 * Only where the order shown is the order being changed: not grouped, not sorted.
 */

type Tasa = { id: string; nombre: string; aplica: string };
const TASAS: Tasa[] = [
  { id: "iva", nombre: "IVA 13%", aplica: "ventas" },
  { id: "it", nombre: "IT 3%", aplica: "ventas" },
  { id: "rc", nombre: "RC-IVA", aplica: "compras" },
];

const draw = (node: ReactNode) =>
  renderToStaticMarkup(<UiCopyProvider copy={SPANISH_COPY}>{node}</UiCopyProvider>);

const tabla = (extra: Partial<Parameters<typeof DataTable<Tasa>>[0]> = {}) =>
  draw(
    <DataTable<Tasa>
      data={TASAS}
      getRowId={(t) => t.id}
      columns={[
        { id: "nombre", header: "nombre", value: (t) => t.nombre },
        { id: "aplica", header: "aplica a", value: (t) => t.aplica },
      ]}
      {...extra}
    />,
  );

const grips = (html: string) => html.split('aria-label="Mover la fila"').length - 1;

test("with onReorder each row has a grip and says its id; without it, none", () => {
  const html = tabla({ onReorder: () => {} });
  assert.equal(grips(html), 3);
  assert.match(html, /data-ui="table\.grip"/);
  assert.match(html, /aria-keyshortcuts="Alt\+ArrowUp Alt\+ArrowDown"/);
  assert.match(html, /draggable="true"/);
  assert.deepEqual(
    [...html.matchAll(/<tr[^>]*data-row-id="([^"]+)"/g)].map(([, id]) => id),
    ["iva", "it", "rc"],
  );
  assert.equal(grips(tabla()), 0);
  assert.doesNotMatch(tabla(), /data-row-id/);
});

test("the grip column is counted: the header has one cell more", () => {
  const head = (html: string) => /<thead[^>]*>([\s\S]*?)<\/thead>/.exec(html)?.[1] ?? "";
  const cells = (html: string) => head(html).match(/<t[hd][\s>]/g)?.length ?? 0;
  assert.equal(cells(tabla({ onReorder: () => {} })), cells(tabla()) + 1);
});

test("sorted by a column, the sort decides the order and there is no grip", () => {
  const html = tabla({ onReorder: () => {}, sort: [{ key: "nombre", direction: "asc" }] });
  assert.equal(grips(html), 0);
});

test("grouped, the piles decide the order and there is no grip", () => {
  const html = tabla({
    onReorder: () => {},
    levels: [
      { id: "aplica", label: "aplica a", keyOf: (t: Tasa) => t.aplica, labelOf: (k) => k },
    ],
  });
  assert.equal(grips(html), 0);
});
