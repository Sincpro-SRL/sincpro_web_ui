import assert from "node:assert/strict";

import { type TabItem, Tabs, TabsPanel, TabsScope } from "@sincpro/web-ui";
import { FileText } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Las dos marcas de una pestaña dicen cosas distintas, y la prueba está para que
 * sigan diciéndolas: el contador dice CUÁNTAS cosas hay —y «0» es una respuesta—
 * y la notificación dice que algo PIDE que lo mires, así que un cero ahí no
 * dibuja nada.
 */

const draw = (tabs: readonly TabItem[]) =>
  renderToStaticMarkup(<Tabs tabs={tabs} current="datos" />);

test("el contador dibuja el cero; la notificación no", () => {
  const out = draw([
    { id: "datos", label: "datos" },
    { id: "evaluacion", label: "evaluación", count: 0 },
    { id: "avisos", label: "avisos", notice: { label: "nada", count: 0 } },
  ]);
  assert.ok(out.includes(">0<"), "«no hay ninguna» es información y se dice");
  assert.ok(!out.includes("nada"), "un cero no pide atención, así que no se dibuja");
});

/* Sin número es un punto. Y un punto de color no va nunca solo: la palabra
   viaja en el texto de la pestaña (`sr-only`, así el nombre sigue conteniendo lo
   que se ve) y en el `title`, como en `StatusDot`. */
test("una notificación sin número es un punto que igual dice qué es", () => {
  const out = draw([
    { id: "datos", label: "datos" },
    { id: "historial", label: "historial", notice: { label: "algo nuevo", tone: "accent" } },
  ]);
  assert.ok(out.includes("bg-accent"));
  assert.ok(out.includes('title="algo nuevo"'));
  assert.ok(out.includes('<span class="sr-only"> · algo nuevo</span>'));
  assert.ok(!out.includes('aria-label="historial'));
});

test("con número, la notificación se cuenta y se pinta por su clase", () => {
  const out = draw([
    { id: "datos", label: "datos" },
    { id: "columnas", label: "columnas", count: 4, notice: { label: "2 rotas", count: 2 } },
  ]);
  /* Las dos marcas conviven: cuatro cosas, dos de ellas rotas. */
  assert.ok(out.includes(">4<"));
  assert.ok(out.includes(">2<"));
  assert.ok(out.includes("text-bad"), "sin tono, `bad`: es el caso por el que existe");
});

test("una pestaña puede llevar su ícono", () => {
  const out = draw([{ id: "datos", label: "datos", icon: FileText }]);
  assert.ok(out.includes("<svg"));
});

/* La ficha es un cuaderno, y una de sus páginas puede llevar otra tira —las clases de
   definiciones de un proyecto—. Esa tira no abre las páginas de la ficha: si dice que las
   controla, un lector de pantalla va a buscar un panel que no está. */
test("una tira dentro de una página no promete un panel del cuaderno de afuera", () => {
  const out = renderToStaticMarkup(
    <TabsScope>
      <Tabs tabs={[{ id: "datos", label: "datos" }]} current="datos" />
      <TabsPanel id="datos">
        <Tabs tabs={[{ id: "guias", label: "guías" }]} current="guias" />
      </TabsPanel>
    </TabsScope>,
  );
  const promised = [...out.matchAll(/aria-controls="([^"]+)"/g)].map((found) => found[1]);
  assert.equal(promised.length, 1, "la tira del cuaderno sí dice cuál es su página");
  for (const id of promised) assert.ok(out.includes(` id="${id}"`), `no está ${id}`);
});
