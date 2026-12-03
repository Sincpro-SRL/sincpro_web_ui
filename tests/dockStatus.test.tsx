import assert from "node:assert/strict";

import { ActionDock } from "@sincpro/web-ui";
import { DirtyBar } from "@sincpro/web-ui/components/record/DirtyActions";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: the floating pill only offered buttons; a screen that wanted to say something
 * wrote its own node, and each pill looked different. While there were changes the pill said
 * nothing unless it was handed a count. These pin the pill's sentence (issue #96): the
 * record's state before the actions, «Cambios sin guardar» while dirty — with what saving
 * will do, or why it cannot yet, under it — and «Guardado» in the same place.
 */

const ACTIONS = [{ id: "lift", label: "Lift the observation", primary: true }];
const noop = () => {};
const message = (html: string) =>
  /data-ui="dock.message"[^>]*data-tone="(\w+)"/.exec(html)?.[1] ?? null;

test("the pill says the record's state before its actions, in the same look everywhere", () => {
  const out = renderToStaticMarkup(
    <ActionDock
      actions={ACTIONS}
      moment={{
        text: "Member under review",
        detail: "The certificate is missing",
        tone: "warn",
      }}
    />,
  );
  assert.equal(message(out), "warn");
  assert.match(out, /Member under review/);
  assert.match(out, /The certificate is missing/);
  /* The sentence comes before the actions. */
  assert.ok(out.indexOf("Member under review") < out.indexOf("Lift the observation"));
});

test("while dirty the pill keeps its sentence: unsaved changes · Discard · Save", () => {
  const out = renderToStaticMarkup(
    <ActionDock
      actions={ACTIONS}
      moment={{ text: "Member under review" }}
      dirty={{ onSave: noop, onDiscard: noop, detail: "The member will be notified" }}
    />,
  );
  assert.match(out, /Unsaved changes/);
  assert.match(out, /The member will be notified/);
  assert.doesNotMatch(out, /Member under review/);
  /* Discard is soft red — it throws work away — and still not a second primary. */
  assert.match(
    out,
    /data-emphasis="secondary" data-size="md" data-surface="chrome" data-destructive="true"/,
  );
  assert.equal(out.match(/data-emphasis="primary"/g)?.length, 1);
});

test("a screen's own words replace the default, and «blocked» explains in place why not", () => {
  const out = renderToStaticMarkup(
    <ActionDock
      actions={ACTIONS}
      dirty={{
        onSave: noop,
        onDiscard: noop,
        message: "Reply not sent",
        detail: "unused while blocked",
        blocked: "Write the reply first",
      }}
    />,
  );
  assert.match(out, /Reply not sent/);
  assert.match(out, /Write the reply first/);
  assert.doesNotMatch(out, /unused while blocked/);
  assert.equal(message(out), "warn");
  /* Save names why it is off. */
  assert.match(out, /aria-describedby="[^"]+"[^>]*>.*?Save/s);
});

test("«Guardado» takes the sentence's place for a moment, in good", () => {
  const out = renderToStaticMarkup(
    <ActionDock actions={ACTIONS} moment={{ text: "Member under review" }} saved />,
  );
  assert.equal(message(out), "good");
  assert.match(out, />Saved</);
  assert.doesNotMatch(out, /Member under review/);
});

test("the settings bar speaks the same sentence", () => {
  const out = renderToStaticMarkup(
    <DirtyBar dirty={{ onSave: noop, onDiscard: noop, changes: 2 }} saved={false} />,
  );
  assert.match(out, /2 changes unsaved/);
  assert.equal(message(out), "accent");
});
