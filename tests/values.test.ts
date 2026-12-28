import assert from "node:assert/strict";

import {
  describeFilter,
  liftRecords,
  treeFromFilter,
  treeToFilter,
  withOperator,
} from "@sincpro/web-ui/components/search/filterTree";
import type { ModelDefinition } from "@sincpro/web-ui/components/search/model";
import { sayValue, valueText } from "@sincpro/web-ui/components/search/values";
import { SPANISH_COPY } from "@sincpro/web-ui/foundations/copy.es";
import { installCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { beforeAll, expect, test } from "vitest";

/* Un filtro puede preguntar por lo que el SERVIDOR lee al correr —«hoy», «este mes», quien está
   conectado—: criteria lo escribe `{"$": "today"}`. Acá se fija que se lea con palabras y que
   abrirlo en el constructor no lo pierda. */

beforeAll(() => installCopy(SPANISH_COPY));

const FACTURA: ModelDefinition = {
  model: "Invoice",
  fields: {
    due: { type: "date", nullable: true, sortable: true, ops: ["=", "<", "between"] },
    total: { type: "number", nullable: false, sortable: true, ops: ["=", ">", "between"] },
    credit_limit: { type: "number", nullable: false, sortable: true, ops: [">"] },
    state: { type: "text", nullable: false, sortable: true, ops: ["=", "in"] },
    owner_id: { type: "text", nullable: true, sortable: true, ops: ["=", "!=", "in"] },
    owner: {
      type: "relation",
      nullable: true,
      sortable: false,
      ops: [],
      relation: { to: "User", many: false, column: "owner_id" },
    },
  },
  translations: {
    labels: { due: { default: "Vence" }, credit_limit: { default: "Límite de crédito" } },
    choices: { state: { paid: { default: "Pagada" } } },
  },
} as unknown as ModelDefinition;

test.each([
  [{ $: "today" }, "hoy"],
  [{ $: "today", plus: { days: -1 } }, "ayer"],
  [{ $: "today", plus: { days: -30 } }, "hace 30 días"],
  /* Un mes antes de hoy no es «el mes pasado», que es un mes entero. */
  [{ $: "today", plus: { months: -1 } }, "hace 1 mes"],
  [{ $: "now", plus: { hours: -2 } }, "hace 2 horas"],
  [{ $: "now", plus: { days: -1 } }, "hace 1 día"],
  [{ $: "today", start_of: "month" }, "el comienzo del mes"],
  [
    { $: "today", plus: { months: -3 }, start_of: "month" },
    "hace 3 meses (el comienzo del mes)",
  ],
  [{ $: "today", plus: { months: 1, days: -1 } }, "hoy +1 mes -1 día"],
  [{ $: "period", name: "yesterday" }, "ayer"],
  [{ $: "period", name: "this_month" }, "este mes"],
  [{ $: "period", name: "last_quarter" }, "el trimestre pasado"],
  [{ $: "period", unit: "week", last: 1 }, "la semana pasada"],
  [{ $: "period", unit: "week", next: 2 }, "las próximas 2 semanas"],
  [
    { $: "period", unit: "month", last: 3, include_current: true },
    "los últimos 3 meses y este mes",
  ],
  [{ $: "context", key: "user_id" }, "user_id de la sesión"],
  [{ $: "param", name: "steps.total" }, "el parámetro steps.total"],
  [{ $: "field", name: "credit_limit" }, "Límite de crédito"],
  /* Lo que esta versión no conoce se muestra como viaja: una frase inventada mentiría. */
  [{ $: "sunrise", at: "La Paz" }, '{"$":"sunrise","at":"La Paz"}'],
  /* También una unidad que nadie cuenta: a medio escribir, o de un servidor más nuevo. */
  [{ $: "today", plus: { da: -30 } }, '{"$":"today","plus":{"da":-30}}'],
  [{ $: "today", plus: { "": -30 } }, '{"$":"today","plus":{"":-30}}'],
  [
    { $: "today", plus: { quarters: -1, days: 2 } },
    '{"$":"today","plus":{"quarters":-1,"days":2}}',
  ],
  [
    { $: "context", key: "report_date", plus: { quarters: -1 } },
    '{"$":"context","key":"report_date","plus":{"quarters":-1}}',
  ],
  [{ $: "now", start_of: "hour" }, '{"$":"now","start_of":"hour"}'],
  [{ $: "context" }, '{"$":"context"}'],
  [{ $: "today", plus: { days: 0 } }, "hoy"],
])("%j se lee «%s»", (value, said) => {
  assert.equal(sayValue(value, { model: FACTURA }), said);
});

test("una lista, un rango, un sí y una elección se leen con sus palabras", () => {
  assert.equal(sayValue([1, 9]), "1, 9");
  assert.equal(sayValue([1, 9], { isRange: true }), "1 y 9");
  assert.equal(sayValue(true), "sí");
  assert.equal(sayValue("paid", { field: "state", model: FACTURA }), "Pagada");
  assert.equal(sayValue(null), "");
});

test("la frase de un filtro dice el período y no un objeto", () => {
  const between = (value: unknown) => ({ field: "due", operator: "between", value });
  assert.equal(
    describeFilter(between({ $: "period", name: "this_month" }), FACTURA),
    "Vence está en este mes",
  );
  assert.equal(
    describeFilter(between([{ $: "today", plus: { days: -30 } }, { $: "today" }]), FACTURA),
    "Vence está entre hace 30 días y hoy",
  );
  assert.equal(
    describeFilter(
      { field: "owner_id", operator: "in", value: [{ $: "context", key: "user_id" }] },
      FACTURA,
    ),
    "owner_id es alguno de user_id de la sesión",
  );
});

test.each([
  { field: "due", operator: "between", value: { $: "period", name: "this_month" } },
  { field: "due", operator: "between", value: [{ $: "today" }, "2026-12-31"] },
  { field: "due", operator: "<", value: { $: "today" } },
  { field: "total", operator: "between", value: [10, 20] },
  { field: "owner_id", operator: "=", value: { $: "context", key: "user_id" } },
  { field: "owner_id", operator: "in", value: [{ $: "context", key: "user_id" }, "7"] },
])("abrir y aplicar $field $operator no cambia lo que se pregunta", (filter) => {
  const tree = liftRecords(treeFromFilter(filter)!, FACTURA);
  expect(treeToFilter(tree)).toEqual(filter);
});

test("un valor que ninguna caja puede tener llega vacío, no como «[object Object]»", () => {
  assert.equal(valueText({ $: "today" }), "");
  assert.equal(valueText(7), "7");
  assert.equal(valueText([1, 2]), "1,2");
  assert.equal(valueText(undefined), "");
});

test("cambiar la comparación conserva el valor sólo si sigue teniendo su forma", () => {
  const rule = (operator: string, value: unknown) => {
    const tree = treeFromFilter({ field: "total", operator, value })!;
    assert.equal(tree.kind, "condition");
    return tree as Extract<typeof tree, { kind: "condition" }>;
  };
  assert.deepEqual(treeToFilter(withOperator(rule("=", 7), ">")), {
    field: "total",
    operator: ">",
    value: 7,
  });
  /* De un rango a uno solo: queda escrito el primer extremo, no la lista. */
  assert.deepEqual(treeToFilter(withOperator(rule("between", [10, 20]), ">")), {
    field: "total",
    operator: ">",
    value: "10",
  });
  /* De uno solo a un rango falta el otro extremo, y una regla a medias no filtra. */
  assert.equal(treeToFilter(withOperator(rule("=", 7), "between")), undefined);
  assert.deepEqual(treeToFilter(withOperator(rule("in", [7, 9]), "=")), {
    field: "total",
    operator: "=",
    value: 7,
  });
});
