import assert from "node:assert/strict";

import {
  embedOf,
  embedProviderOf,
  FormModeProvider,
  isRichTextEmpty,
  isRichTextUri,
  RichTextInput,
  richTextPlain,
  richTextPurifyConfig,
  RichTextValue,
  SPANISH_COPY,
  UiCopyProvider,
} from "@sincpro/web-ui";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: on the server (and here, in Node) there is no DOM for DOMPurify to clean with, so
 * the rich text must come out as TEXT — never as the HTML it arrived with. The cleaning itself
 * and the editor are driven in a real browser by `2 · Primitivas/Campos/Texto enriquecido`.
 */

const html = (children: ReactNode) =>
  renderToStaticMarkup(<UiCopyProvider copy={SPANISH_COPY}>{children}</UiCopyProvider>);

const HOSTILE =
  '<p>Hola <strong>equipo</strong></p><img src=x onerror="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)">clic</a>';

test("without a DOM, rich text is drawn as its words, nothing that runs", () => {
  const out = html(<RichTextValue value={HOSTILE} />);
  assert.ok(out.includes("Hola equipo"));
  assert.ok(!out.includes("<script"));
  assert.ok(!out.includes("onerror"));
  assert.ok(!out.includes("javascript:"));
  assert.ok(!out.includes("<strong"), "the tags are text-only on the server");
});

test("an emptied editor counts as nothing", () => {
  assert.ok(isRichTextEmpty("<p></p>"));
  assert.ok(isRichTextEmpty(""));
  assert.ok(isRichTextEmpty(null));
  assert.ok(!isRichTextEmpty("<p>x</p>"));
  assert.ok(!isRichTextEmpty('<p><img src="data:image/png;base64,AAA"></p>'));
  assert.ok(html(<RichTextValue value="<p></p>" />).includes("sin definir"));
});

test("the plain text keeps the spaces between blocks and decodes entities", () => {
  assert.equal(richTextPlain("<p>uno</p><p>dos &amp; tres</p>"), "uno dos & tres");
  assert.equal(richTextPlain("<ul><li>a</li><li>b</li></ul>"), "a b");
});

test("read mode never mounts the editor", () => {
  const out = html(
    <FormModeProvider value="read">
      <RichTextInput value="<p>Nota</p>" />
    </FormModeProvider>,
  );
  assert.ok(out.includes("Nota"));
  assert.ok(!out.includes("contenteditable"));
});

test("edit mode holds the place while the editor chunk loads", () => {
  const out = html(<RichTextInput aria-label="Notas" value="" />);
  assert.match(out, /aria-busy="true"/);
});

/* ── #85: an article — relative addresses, videos, server rendering ─────────────────────── */

test("an address of the application's own (relative) stays; another scheme does not", () => {
  for (const kept of [
    "/v1/media/12",
    "/noticias/inauguracion",
    "noticias/x",
    "../foto.jpg",
    "#arriba",
    "?page=2",
    "https://sincpro.com.bo",
    "mailto:hola@sincpro.com.bo",
    "tel:+59170000000",
    "data:image/png;base64,AAA",
  ])
    assert.ok(isRichTextUri(kept), kept);
  for (const dropped of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "java\tscript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml,<svg onload=alert(1)>",
  ])
    assert.ok(!isRichTextUri(dropped), dropped);
});

test("a video's address becomes the player of an allowed provider — and only that", () => {
  const both = ["youtube", "vimeo"] as const;
  const nocookie = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
  for (const address of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "youtube.com/watch?v=dQw4w9WgXcQ&list=x",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://m.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
    nocookie,
  ])
    assert.deepEqual(embedOf(address, both), { provider: "youtube", src: nocookie }, address);
  assert.equal(
    embedOf("https://youtu.be/dQw4w9WgXcQ?t=1m30s", both)?.src,
    `${nocookie}?start=90`,
  );
  assert.deepEqual(embedOf("https://vimeo.com/76979871", both), {
    provider: "vimeo",
    src: "https://player.vimeo.com/video/76979871",
  });
  assert.equal(
    embedOf("https://vimeo.com/76979871/ab12cd34ef", both)?.src,
    "https://player.vimeo.com/video/76979871?h=ab12cd34ef",
  );
  assert.equal(embedOf("https://vimeo.com/76979871", ["youtube"]), null, "not allowed");
  assert.equal(embedOf("https://evil.example/watch?v=dQw4w9WgXcQ", both), null);
  assert.equal(embedOf("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ", both), null);
  assert.equal(embedOf("javascript:alert(1)", both), null);
  assert.equal(embedOf("no es un video", both), null);
});

test("an iframe is a player only at its canonical address, exactly", () => {
  const both = ["youtube", "vimeo"] as const;
  assert.equal(
    embedProviderOf("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", both),
    "youtube",
  );
  assert.equal(embedProviderOf("https://player.vimeo.com/video/76979871", both), "vimeo");
  assert.equal(embedProviderOf("https://www.youtube.com/embed/dQw4w9WgXcQ", both), null);
  assert.equal(
    embedProviderOf("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1", both),
    null,
  );
  assert.equal(
    embedProviderOf("https://player.vimeo.com/video/76979871", ["youtube"]),
    null,
    "a provider not allowed",
  );
  const config = richTextPurifyConfig({ embeds: both });
  assert.ok(config.ALLOWED_TAGS?.includes("iframe"));
  assert.ok(!richTextPurifyConfig().ALLOWED_TAGS?.includes("iframe"), "no embeds, no iframe");
});

test("a value the server already cleaned is drawn as HTML on the server render", () => {
  const article = '<h2>Inauguración</h2><p><img src="/v1/media/12" alt="La sede"></p>';
  const out = html(<RichTextValue value={article} sanitized />);
  assert.ok(out.includes("<h2>Inauguración</h2>"));
  assert.ok(out.includes('src="/v1/media/12"'));
  const plain = html(<RichTextValue value={article} />);
  assert.ok(!plain.includes("<h2"), "without the server's word, still only the words");
});

test("a video counts as something written", () => {
  assert.ok(
    !isRichTextEmpty(
      '<div data-embed="youtube"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"></iframe></div>',
    ),
  );
});
