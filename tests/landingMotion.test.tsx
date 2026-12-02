import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Appear, DrawOnScroll, EnterOnScroll, Ribbon, Rise } from "@sincpro/web-ui";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/* Issue #89: a site's landing motion. Rendered on the server (a Next.js site): the final
   state is the HTML, and the motion is CSS that only plays when motion is allowed. */

const TOKENS = readFileSync(join(import.meta.dirname, "..", "src", "tokens.css"), "utf8");

/** The text a reader gets: the markup without its tags. */
const text = (html: string) => html.replace(/<[^>]+>/g, "");

test("a headline that rises is the whole headline on the server, read with its spaces", () => {
  const html = renderToStaticMarkup(
    <h1>
      <Rise lines={["¿Tu auditor está", "habilitado para ejercer?"]} />
    </h1>,
  );
  assert.equal(text(html), "¿Tu auditor está habilitado para ejercer?");
  assert.equal(html.match(/class="rise-line"/g)?.length, 2);
  assert.match(html, /--motion-step:0/);
  assert.match(html, /--motion-step:1/);
});

test("what follows the headline takes its step on the same clock", () => {
  const html = renderToStaticMarkup(
    <Appear step={2} as="p">
      Verifica en el registro
    </Appear>,
  );
  assert.match(html, /^<p data-ui="appear" class="appear-in" style="--motion-step:2">/);
});

test("lines drawn by the scroll and rows that enter are there, whole, in the HTML", () => {
  const rule = renderToStaticMarkup(
    <DrawOnScroll axis="y">
      <span>línea</span>
    </DrawOnScroll>,
  );
  assert.match(rule, /data-axis="y" class="draw-on-scroll-y"/);
  /* No inline transform or opacity: what hides it is only the animation, never the markup. */
  assert.doesNotMatch(rule, /style=/);
  const row = renderToStaticMarkup(<EnterOnScroll as="li">fila</EnterOnScroll>);
  assert.match(row, /^<li data-ui="enter-on-scroll" class="enter-on-scroll">fila<\/li>$/);
});

test("the ribbon on the server is a row to scroll: the list once, no copy, no pause", () => {
  const html = renderToStaticMarkup(
    <Ribbon label="Galería">
      <a href="/a">uno</a>
      <a href="/b">dos</a>
      <a href="/c">tres</a>
    </Ribbon>,
  );
  assert.match(html, /<section data-ui="ribbon" aria-label="Galería"/);
  assert.doesNotMatch(html, /data-moving/);
  assert.equal(html.match(/<a /g)?.length, 3);
  assert.doesNotMatch(html, /ribbon\.copy/);
  assert.match(html, /data-ui="ribbon\.viewport" tabindex="0"[^>]*overflow-x-auto/);
  assert.doesNotMatch(html, /aria-label="Pause/);
});

/** The body of every `@utility` and the at-rules around each `animation`, as written. */
function utility(name: string): string {
  const start = TOKENS.indexOf(`@utility ${name} {`);
  assert.notEqual(start, -1, name);
  let depth = 0;
  for (let at = TOKENS.indexOf("{", start); at < TOKENS.length; at++) {
    if (TOKENS[at] === "{") depth++;
    if (TOKENS[at] === "}" && --depth === 0) return TOKENS.slice(start, at + 1);
  }
  throw new Error(name);
}

test("every site motion animates only with motion allowed — the global 1ms rule is not enough", () => {
  for (const name of [
    "rise-line",
    "appear-in",
    "draw-on-scroll-x",
    "draw-on-scroll-y",
    "enter-on-scroll",
    "ribbon-track",
  ]) {
    const body = utility(name);
    const guard = body.indexOf("@media (prefers-reduced-motion: no-preference)");
    assert.notEqual(guard, -1, `${name}: no no-preference guard`);
    assert.ok(body.indexOf("animation") > guard, `${name}: animates outside the guard`);
  }
  for (const name of ["draw-on-scroll-x", "draw-on-scroll-y", "enter-on-scroll"]) {
    const body = utility(name);
    assert.match(body, /@supports \(animation-timeline: view\(\)\)/, name);
    /* After the shorthand, or `animation` resets it to the document's time. */
    assert.ok(
      body.indexOf("animation-timeline: view();") > body.indexOf("animation:"),
      `${name}: timeline before the shorthand`,
    );
  }
});
