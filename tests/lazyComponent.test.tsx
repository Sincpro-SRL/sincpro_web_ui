import assert from "node:assert/strict";

import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: what a person sees of it — nothing held back, a failed download asked again — is
 * `Foundations/Descargas`. Here, what is asked for and when.
 */

function Plan({ warehouse }: { warehouse: string }) {
  return <p>Plano de {warehouse}</p>;
}
const draw = (Piece: typeof Plan) =>
  renderToStaticMarkup(<Piece warehouse="Senkata" />).replace(/<!--.*?-->/g, "");
const arrived = () => new Promise((done) => setTimeout(done, 0));

test("nada se pide hasta que se dibuja, y se pide una sola vez", async () => {
  let downloads = 0;
  const Piece = lazyComponent(
    async () => {
      downloads += 1;
      return Plan;
    },
    ({ warehouse }) => <p>Cargando {warehouse}</p>,
  );
  assert.equal(downloads, 0, "declared, it costs nothing");

  assert.equal(
    draw(Piece),
    "<p>Cargando Senkata</p>",
    "its place, with the piece's own props",
  );
  await arrived();
  assert.equal(draw(Piece), "<p>Plano de Senkata</p>");
  assert.equal(draw(Piece), "<p>Plano de Senkata</p>");
  assert.equal(downloads, 1);
});

test("una descarga que falló se vuelve a pedir la próxima vez que se dibuja", async () => {
  let downloads = 0;
  const Piece = lazyComponent(async () => {
    downloads += 1;
    if (downloads === 1) throw new Error("se cortó la conexión");
    return Plan;
  });
  assert.equal(draw(Piece), "", "nothing written to hold its place: nothing drawn");
  await arrived();
  draw(Piece);
  await arrived();
  assert.equal(draw(Piece), "<p>Plano de Senkata</p>");
  assert.equal(downloads, 2);
});
