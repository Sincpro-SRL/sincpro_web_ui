import assert from "node:assert/strict";

import {
  Carousel,
  CheckField,
  NotificationPanel,
  officeKind,
  PortalNav,
  previewKind,
  StoryBar,
} from "@sincpro/web-ui";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/* Issue #87: what a social page needs, rendered on the server (a Next.js site) and chosen
   without a browser. */

test("a file's kind: video, audio and the three Office families", () => {
  assert.equal(previewKind("asamblea.mp4"), "video");
  assert.equal(previewKind("clip", "video/webm"), "video");
  assert.equal(previewKind("mensaje.mp3"), "audio");
  assert.equal(previewKind("nota.ogg"), "audio");
  assert.equal(previewKind("costos.xlsx"), "office");
  assert.equal(officeKind("acta.docx"), "doc");
  assert.equal(officeKind("x", "application/vnd.ms-powerpoint"), "slides");
  assert.equal(previewKind("datos.csv"), "text");
  assert.equal(previewKind("respaldo.zip"), "other");
});

test("the carousel renders every slide on the server, each with its position", () => {
  const html = renderToStaticMarkup(
    <Carousel label="Noticias" autoplay={4000}>
      <p>uno</p>
      <p>dos</p>
      <p>tres</p>
    </Carousel>,
  );
  assert.match(html, /aria-roledescription="carousel"/);
  assert.equal(html.match(/data-ui="carousel\.slide"/g)?.length, 3);
  assert.match(html, /aria-label="2 of 3"/);
  /* The server answers «reduce motion»: no pause button until the browser says otherwise. */
  assert.doesNotMatch(html, /aria-label="Pause"/);
});

test("the portal menu is real links, the current one marked", () => {
  const html = renderToStaticMarkup(
    <PortalNav
      current="cuotas"
      sections={[
        {
          title: "Mi cuenta",
          items: [
            { key: "inicio", label: "Inicio", href: "/inicio" },
            { key: "cuotas", label: "Cuotas", href: "/cuotas", count: 2 },
          ],
        },
      ]}
    />,
  );
  assert.match(html, /<a href="\/cuotas"[^>]*aria-current="page"/);
  assert.match(html, /<a href="\/inicio"/);
});

test("the notification panel groups by today and before", () => {
  const html = renderToStaticMarkup(
    <NotificationPanel
      now={new Date("2026-12-01T12:00:00")}
      items={[
        { id: "a", title: "Hoy pasó", when: "2026-12-01T09:00:00", unread: true },
        { id: "b", title: "Ayer pasó", when: "2026-11-30T09:00:00" },
      ]}
    />,
  );
  assert.ok(html.indexOf("Today") < html.indexOf("Hoy pasó"));
  assert.ok(html.indexOf("Earlier") < html.indexOf("Ayer pasó"));
  assert.match(html, /data-unread=""/);
});

test("a yes/no row and the stories bar render on the server", () => {
  const check = renderToStaticMarkup(
    <CheckField label="Boletín" checked onChange={() => {}} />,
  );
  assert.match(check, /data-ui="check-field"/);
  const bar = renderToStaticMarkup(
    <StoryBar onOpen={() => {}} people={[{ id: "a", name: "Ana", items: [], seen: true }]} />,
  );
  assert.match(bar, /data-seen=""/);
});
