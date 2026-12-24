import assert from "node:assert/strict";

import {
  ChangeReview,
  clashesOf,
  DocumentTrail,
  Matrix,
  Requirements,
  requirementsLeft,
} from "@sincpro/web-ui";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

test("an optional requirement does not hold the record back", () => {
  const items = [
    { id: "a", label: "Factura", done: true },
    { id: "b", label: "Foto", done: false, optional: true },
  ];
  assert.deepEqual(requirementsLeft(items), { left: 0, total: 1 });
});

test("only what is pending offers its action", () => {
  const html = renderToStaticMarkup(
    <Requirements
      stage="Cobrado"
      items={[
        { id: "a", label: "Factura", done: true, action: "emitir" },
        { id: "b", label: "Cobro", done: false, action: "registrar" },
      ]}
    />,
  );
  assert.ok(!html.includes("emitir"));
  assert.ok(html.includes("registrar"));
});

test("a step of the trail with nothing stays, and one with many says how many are left", () => {
  const html = renderToStaticMarkup(
    <DocumentTrail
      max={1}
      steps={[
        {
          id: "f",
          label: "Facturas",
          documents: [
            { id: "1", name: "F-1" },
            { id: "2", name: "F-2" },
          ],
        },
        { id: "c", label: "Cobros", documents: [] },
      ]}
    />,
  );
  assert.ok(html.includes("Cobros"));
  assert.ok(html.includes("F-1") && !html.includes("F-2"));
  assert.match(html, /and 1 more|y 1 más/);
});

test("a record in neither axis of a matrix is counted, not lost", () => {
  const html = renderToStaticMarkup(
    <Matrix
      label="Riesgos"
      rows={[{ id: "alta", label: "Alta" }]}
      columns={[{ id: "alto", label: "Alto" }]}
      items={[
        { id: "r1", p: "alta", i: "alto" },
        { id: "r2", p: "media", i: "alto" },
      ]}
      keyOf={(r) => r.id}
      rowOf={(r) => r.p}
      columnOf={(r) => r.i}
      render={(r) => r.id}
    />,
  );
  assert.ok(html.includes("r1") && !html.includes("r2"));
  assert.match(html, /1 (outside the matrix|fuera de la matriz)/);
});

test("a short visit inside a long one does not hide the clash with the next", () => {
  const at = (h: number) => new Date(2026, 0, 1, h);
  const visits = [
    { id: "larga", from: at(8), to: at(14) },
    { id: "corta", from: at(9), to: at(10) },
    { id: "tarde", from: at(13), to: at(15) },
    { id: "pegada", from: at(15), to: at(16) },
  ];
  const clashing = clashesOf(
    visits,
    (v) => v.from,
    (v) => v.to,
  );
  assert.deepEqual(
    visits.filter((v) => clashing.has(v)).map((v) => v.id),
    ["larga", "corta", "tarde"],
  );
});

test("a review the assistant did not propose does not carry its name", () => {
  const review = (assisted?: boolean) =>
    renderToStaticMarkup(
      <ChangeReview assisted={assisted} onApply={() => {}} onDiscard={() => {}}>
        <ChangeReview.Change id="a" label="Precio" before="1" after="2" />
      </ChangeReview>,
    );
  assert.ok(review().includes('data-assist="label"'));
  assert.ok(!review(false).includes('data-assist="label"'));
});

test("the document on screen is always in its trail, past the ones that fit", () => {
  const documents = [1, 2, 3, 4, 5].map((n) => ({ id: String(n), name: `FAC-${n}` }));
  const html = renderToStaticMarkup(
    <DocumentTrail current="5" steps={[{ id: "f", label: "Facturas", documents }]} />,
  );
  assert.match(html, /aria-current="true"[^>]*>.*FAC-5/);
  assert.ok(html.includes("FAC-2") && !html.includes("FAC-3"));
  assert.match(html, /and 2 more|y 2 más/);
});
