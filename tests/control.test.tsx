import assert from "node:assert/strict";

import { type ControlProps, Field, FormModeProvider, useControl } from "@sincpro/web-ui";
import { ControlStateContext } from "@sincpro/web-ui/foundations/form";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: every control of the package —and every one an application writes— connects to its
 * form with `useControl`. The order it resolves in is the contract: what the control was given,
 * then its field, then the place it sits in (a cell), and a name of its own only where no label
 * gives it one. The probe draws what it answers, so nothing of React Aria is between.
 */
type Resolved = Omit<ReturnType<typeof useControl>, "controlProps"> & {
  controlProps: Record<string, unknown>;
};

function resolved(
  own: ControlProps,
  around: (control: ReactElement) => ReactElement = (control) => control,
  placeholder?: string,
): Resolved {
  let answer: Resolved | undefined;
  function Probe() {
    answer = useControl(own, placeholder);
    return null;
  }
  renderToStaticMarkup(around(<Probe />));
  assert.ok(answer !== undefined, "the probe was drawn");
  return answer;
}

const inField = (control: ReactElement) => (
  <Field label="Firma" htmlFor="firma" hint="La del cliente." error="Falta la firma.">
    {control}
  </Field>
);

test("inside a field, the field names it, describes it and says it is wrong", () => {
  const control = resolved({ "aria-label": "Otro nombre" }, inField, "Firmá acá");
  assert.equal(control.id, "firma");
  assert.equal(control.labelledBy, "firma-label");
  assert.deepEqual(control.describedBy?.split(" ").sort(), ["firma-error", "firma-hint"]);
  assert.equal(control.invalid, true);
  /* The label is its name: with one of its own beside it, it would be read twice. */
  assert.equal(control.name, undefined);
  assert.deepEqual(control.controlProps, {
    id: "firma",
    "aria-labelledby": "firma-label",
    "aria-label": undefined,
    isInvalid: true,
    isDisabled: false,
  });
});

test("what the control was given wins over its field", () => {
  const control = resolved(
    { id: "propia", describedBy: "aparte", invalid: false, disabled: true },
    inField,
  );
  assert.equal(control.id, "propia");
  assert.equal(control.describedBy, "aparte");
  assert.equal(control.invalid, false);
  assert.equal(control.controlProps["isDisabled"], true);
});

test("outside a field it takes the name it was given, and the placeholder when it has none", () => {
  assert.equal(resolved({ "aria-label": "Cantidad" }, undefined, "0").name, "Cantidad");
  assert.equal(resolved({}, undefined, "Buscar un cliente").name, "Buscar un cliente");
  assert.equal(resolved({}).name, undefined);
});

test("in a cell it is wrong when the cell is", () => {
  const control = resolved({}, (cell) => (
    <ControlStateContext.Provider value={{ describedBy: "por-que", invalid: true }}>
      {cell}
    </ControlStateContext.Provider>
  ));
  assert.equal(control.describedBy, "por-que");
  assert.equal(control.invalid, true);
});

test("it is read when the form is, unless it says otherwise", () => {
  const inReading = (control: ReactElement) => (
    <FormModeProvider value="read">{control}</FormModeProvider>
  );
  assert.equal(resolved({}).isRead, false);
  assert.equal(resolved({}, inReading).isRead, true);
  assert.equal(resolved({ mode: "edit" }, inReading).isRead, false);
  assert.equal(resolved({ mode: "read" }).isRead, true);
});
