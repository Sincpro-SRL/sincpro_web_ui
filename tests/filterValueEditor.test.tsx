import assert from "node:assert/strict";

import {
  FilterBuilder,
  installCopy,
  type ModelDefinition,
  SPANISH_COPY,
  type ValueEditor,
} from "@sincpro/web-ui";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: criteria writes some values as an object the server reads when the search runs —
 * `{"$": "today"}` —, and the builder says them with words because no box of its own can hold
 * them. The application's control can: it is handed the value as it travels, so it is asked
 * first, for these as for any other.
 */

installCopy(SPANISH_COPY);

const MODEL: ModelDefinition = {
  aggregate: "invoice",
  identity: "id",
  fields: { due: { type: "date", nullable: true, sortable: true, ops: ["=", "<", ">"] } },
};

const builder = (value: unknown, valueEditor?: ValueEditor) =>
  renderToStaticMarkup(
    <FilterBuilder
      model={MODEL}
      initial={{ field: "due", operator: "<", value }}
      valueEditor={valueEditor}
      onApply={() => undefined}
    />,
  );

const ownControl: ValueEditor = () => <b>el control de la aplicación</b>;

test("the application's control draws every value of its field, the server's dates too", () => {
  for (const value of ["2026-12-01", { $: "today" }]) {
    assert.match(builder(value, ownControl), /el control de la aplicación/, String(value));
  }
});

test("a field it leaves to the builder says a server's date with words", () => {
  const html = builder({ $: "today", plus: { days: -30 } }, () => undefined);
  assert.match(html, />hace 30 días</);
});

test("a server's date nobody can say yet is shown as it is written, and the builder stands", () => {
  /* As someone types it: «days» on its way. */
  assert.match(builder({ $: "today", plus: { da: -30 } }), /&quot;da&quot;:-30/);
});
