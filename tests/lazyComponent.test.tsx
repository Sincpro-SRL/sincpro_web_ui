import assert from "node:assert/strict";

import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import { renderToStaticMarkup } from "react-dom/server";
import { test, vi } from "vitest";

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

/** What each browser and each bundler says of a file that did not come. */
const DID_NOT_COME = [
  "Failed to fetch dynamically imported module: https://app.bo/assets/Plan.js",
  "error loading dynamically imported module: https://app.bo/assets/Plan.js",
  "Importing a module script failed.",
  "Loading chunk 418 failed. (error: https://app.bo/418.js)",
  "Failed to load chunk /_next/static/chunks/0p2hz.js from module 623210",
];

test("la que no llegó porque se cortó la señal se pide de nuevo sola, mientras se espera", async () => {
  vi.useFakeTimers();
  try {
    for (const said of DID_NOT_COME) {
      let downloads = 0;
      const Piece = lazyComponent(async () => {
        downloads += 1;
        if (downloads < 3) throw new TypeError(said);
        return Plan;
      });
      draw(Piece);
      await vi.advanceTimersByTimeAsync(5_000);
      assert.equal(draw(Piece), "<p>Plano de Senkata</p>", said);
      assert.equal(downloads, 3, said);
    }
  } finally {
    vi.useRealTimers();
  }
});

test("la que llegó y no arranca no se pide más: pedirla de nuevo no la arregla", async () => {
  vi.useFakeTimers();
  try {
    let downloads = 0;
    const Piece = lazyComponent(async (): Promise<typeof Plan> => {
      downloads += 1;
      throw new ReferenceError("Iterator is not defined");
    });
    draw(Piece);
    await vi.advanceTimersByTimeAsync(60_000);
    assert.equal(downloads, 1);
  } finally {
    vi.useRealTimers();
  }
});
