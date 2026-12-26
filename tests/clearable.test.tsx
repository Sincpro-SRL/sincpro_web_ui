import assert from "node:assert/strict";

import { Picker, type PickerProps } from "@sincpro/web-ui";
import { choiceOf } from "@sincpro/web-ui/foundations/clearable";
import type { ComponentProps, Dispatch, SetStateAction } from "react";
import { test } from "vitest";

/**
 * Context: what a picker hears depends on whether it may be left empty, and an application reads
 * that from the type. These lines are the proof, checked by the compiler (`make verify-format`): each
 * `@ts-expect-error` fails the day the mistake compiles.
 */
const ITEMS = [{ id: "c1", name: "Globex" }];
declare const setName: Dispatch<SetStateAction<string>>;
declare const setMaybe: Dispatch<SetStateAction<string | null>>;
declare const required: boolean;

export const WHAT_COMPILES = () => (
  <>
    <Picker items={ITEMS} onChange={setName} />
    <Picker items={ITEMS} onChange={(id) => setName(id.trim())} />
    <Picker items={ITEMS} clearable onChange={setMaybe} />
    <Picker items={ITEMS} clearable onChange={(id) => setMaybe(id ?? null)} />
    {/* Known only while it runs: it may be `null`, and nobody has to write the type. */}
    <Picker items={ITEMS} clearable={!required} onChange={(id) => setMaybe(id)} />
    {/* @ts-expect-error it says `null` to somebody who does not take it */}
    <Picker items={ITEMS} clearable onChange={setName} />
    {/* @ts-expect-error it may say it */}
    <Picker items={ITEMS} clearable={!required} onChange={setName} />
    <CustomerPicker onChange={setName} />
    <AnyCustomerPicker clearable onChange={(id) => setMaybe(id)} />
  </>
);

/** An application's own picker: what it fixes is left out, the rest is the picker's. */
function CustomerPicker(props: Omit<PickerProps, "items">) {
  return <Picker items={ITEMS} {...props} />;
}
function AnyCustomerPicker<MayBeEmpty extends boolean = false>(
  props: Omit<PickerProps<MayBeEmpty>, "items">,
) {
  return <Picker<MayBeEmpty> items={ITEMS} {...props} />;
}
export const Whole = (props: ComponentProps<typeof Picker>) => <Picker {...props} />;

test("only a control that may be left empty is given a way to empty itself", () => {
  const heard: (string | null)[] = [];
  const onChange = (next: string | null) => void heard.push(next);
  assert.equal(choiceOf({ onChange }).clear, undefined);
  assert.equal(choiceOf({ clearable: false, onChange }).clear, undefined);
  assert.equal(choiceOf({ clearable: true }).clear, undefined);
  const { choose, clear } = choiceOf<string>({ clearable: true, onChange });
  choose?.("c1");
  clear?.();
  assert.deepEqual(heard, ["c1", null]);
});
