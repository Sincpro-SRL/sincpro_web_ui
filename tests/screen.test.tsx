import assert from "node:assert/strict";

import {
  BackLink,
  ByScreen,
  RowActionButtons,
  type Stage,
  StageStrip,
  StatusBar,
  useScreen,
} from "@sincpro/web-ui";
import { Printer } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: what a server writes of a piece that is another one on a phone. It does not know the
 * window, so either it says `desktop` (`useScreen`) or it writes both and the classes show one
 * (`ByScreen`). What a phone draws once React is there is in the stories.
 */

function Says() {
  return <p>{useScreen()}</p>;
}

test("a server answers desktop, and a window that says nothing too", () => {
  assert.equal(renderToStaticMarkup(<Says />), "<p>desktop</p>");
});

test("ByScreen writes both on a server, each shown by its classes, in no box of its own", () => {
  assert.equal(
    renderToStaticMarkup(<ByScreen phone={<b>bar</b>} desktop={<i>menu</i>} />),
    '<div class="contents sm:hidden"><b>bar</b></div><div class="contents max-sm:hidden"><i>menu</i></div>',
  );
});

test("a side left out writes nothing", () => {
  assert.equal(
    renderToStaticMarkup(<ByScreen phone={<b>bar</b>} />),
    '<div class="contents sm:hidden"><b>bar</b></div>',
  );
});

const STAGES: readonly Stage[] = [
  { id: "draft", label: "Draft" },
  { id: "sent", label: "Sent" },
  { id: "paid", label: "Paid" },
];

test("the stage bar gives a phone the strip only while nobody said what each stage shows", () => {
  const strip = /data-look="strip"/;
  assert.match(renderToStaticMarkup(<StatusBar stages={STAGES} current="sent" />), strip);
  assert.doesNotMatch(
    renderToStaticMarkup(<StatusBar stages={STAGES} current="sent" display="both" />),
    strip,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(
      <StatusBar stages={STAGES} current="sent" renderStage={(stage) => stage.label} />,
    ),
    strip,
  );
});

test("stages an application draws stay in the bar, folded past four on a phone", () => {
  const six = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, label: `Stage ${id}` }));
  const drawn = renderToStaticMarkup(
    <StatusBar stages={six} current="b" renderStage={(stage) => stage.label} />,
  );
  assert.match(drawn, /sm:hidden">2\/6</);
  /* The system's own are the strip's to fold: the bar written beside it carries no copy of it. */
  const own = renderToStaticMarkup(<StatusBar stages={six} current="b" />);
  assert.equal(own.match(/>2\/6</g)?.length, 1);
});

test("the strip says each stage once, and marks the current one", () => {
  const html = renderToStaticMarkup(<StageStrip stages={STAGES} current="sent" />);
  assert.equal(html.match(/<li/g)?.length, 3);
  assert.equal(html.match(/>Sent</g)?.length, 1);
  assert.equal(html.match(/aria-current="step"/g)?.length, 1);
});

test("the way back needs somewhere to go back to", () => {
  assert.equal(renderToStaticMarkup(<BackLink crumbs={[{ label: "Payments" }]} />), "");
  const html = renderToStaticMarkup(
    <BackLink crumbs={[{ label: "Payments", onClick: () => {} }, { label: "No. 10" }]} />,
  );
  assert.match(html, /Payments/);
  /* Named by where it is, as the trail; the name itself is written right under it. */
  assert.match(html, /aria-label="[^"]*No\. 10"/);
});

test("on a desktop a row shows two actions, or as many as it is told", () => {
  const actions = ["a", "b", "c", "d"].map((id) => ({
    id,
    label: `Print ${id}`,
    icon: Printer,
    onSelect: () => {},
  }));
  const shown = (html: string) => html.match(/aria-label="Print /g)?.length ?? 0;
  assert.equal(shown(renderToStaticMarkup(<RowActionButtons actions={actions} />)), 2);
  assert.equal(
    shown(renderToStaticMarkup(<RowActionButtons actions={actions} inline={0} />)),
    0,
  );
});
