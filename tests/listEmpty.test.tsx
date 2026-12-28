import assert from "node:assert/strict";

import type { Pivot } from "@sincpro/web-ui/foundations/pivot";
import { installCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { ListView } from "@sincpro/web-ui/views/list/ListView";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * UNA LISTA VACÍA SIEMPRE DICE POR QUÉ.
 *
 * Declarar el aviso es opcional, y sin declararlo no se dibujaba nada: un panel
 * en blanco, sin filas y sin explicación, que no dice si no hay nada o si el
 * recorte se comió todo. Lo declarado gana igual —«subí un CSV» sabe qué se
 * puede hacer— y esto es lo que se dice cuando nadie sabía qué decir.
 */

installCopy({
  locale: "es-BO",
  list: { empty: "Todavía no hay nada acá.", emptyFiltered: "Nada coincide." },
});

type Fila = { id: string };

const draw = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);

/** Cómo se dibuja una fila. Es obligatorio aunque no haya ninguna: una lista
 *  declara cómo se lee su contenido antes de saber si tiene. */
const fila = (one: Fila) => ({ name: one.id });

test("sin nada declarado, igual se dice que no hay nada", () => {
  const out = draw(<ListView<Fila> items={[]} keyOf={(one) => one.id} row={fila} />);
  assert.ok(out.includes("Todavía no hay nada acá."));
});

/* Vacía POR EL RECORTE es otra situación: no falta contenido, sobra un filtro. */
test("vacía por el recorte se dice distinto", () => {
  const out = draw(<ListView<Fila> items={[]} keyOf={(one) => one.id} row={fila} filtered />);
  assert.ok(out.includes("Nada coincide."));
  assert.ok(!out.includes("Todavía no hay nada acá."));
});

/* Lo declarado gana: sabe qué se puede hacer, y una frase general no. */
test("lo declarado gana sobre el respaldo", () => {
  const out = draw(
    <ListView<Fila>
      items={[]}
      keyOf={(one) => one.id}
      row={fila}
      empty={{ sentence: "Subí un CSV para empezar." }}
    />,
  );
  assert.ok(out.includes("Subí un CSV para empezar."));
  assert.ok(!out.includes("Todavía no hay nada acá."));
});

/* Cargando no es vacío: la frase de «no hay nada» contestaría otra pregunta
   mientras los datos siguen en camino. La silueta ocupa el lugar y la frase
   de carga queda para quien no ve las barras. */
test("cargando no se dice como un vacío", () => {
  const out = draw(
    <ListView<Fila>
      items={[]}
      keyOf={(one) => one.id}
      row={fila}
      state={{ loading: true }}
    />,
  );
  assert.ok(out.includes("Loading"));
  assert.ok(out.includes('aria-busy="true"'));
  assert.ok(!out.includes("Todavía no hay nada acá."));
  assert.ok(!out.includes("Nada coincide."));
});

/* Un rechazo tampoco es vacío: se dice lo que pasó, y nada más. Una grilla sin nada al lado
   se lee como «no hay». La tabla deja sus encabezados: dicen qué se preguntó. */
test("rechazada sin nada en mano, lo único que se dice es el rechazo", () => {
  const nada: Pivot = {
    rows: { levels: [], keys: [] },
    columns: { levels: [], keys: [] },
    measures: [],
    cell: () => undefined,
  };
  const refused = (more: Partial<Parameters<typeof ListView<Fila>>[0]>) =>
    draw(
      <ListView<Fila>
        items={[]}
        keyOf={(one) => one.id}
        row={fila}
        state={{ error: "El conteo está ocupado." }}
        {...more}
      />,
    );
  const crossed = refused({ present: "pivot", presents: ["pivot"], pivot: { folded: nada } });
  assert.ok(crossed.includes("El conteo está ocupado."));
  assert.ok(!crossed.includes("<table"));
  assert.ok(!crossed.includes("Todavía no hay nada acá."));

  const columns = [{ id: "id", header: "Número", value: (one: Fila) => one.id }];
  const table = refused({ present: "table", presents: ["table"], columns });
  assert.ok(table.includes("El conteo está ocupado."));
  assert.ok(table.includes("Número"));

  // Con algo en mano, lo que hay se queda: el rechazo es de lo que se volvió a pedir.
  const again = refused({ items: [{ id: "F-1" }] });
  assert.ok(again.includes("F-1") && again.includes("El conteo está ocupado."));
});

/* Y con filas no se dice nada de esto. */
test("con filas no hay aviso de vacío", () => {
  const out = draw(
    <ListView<Fila> items={[{ id: "a" }]} keyOf={(one) => one.id} row={fila} />,
  );
  assert.ok(!out.includes("Todavía no hay nada acá."));
  assert.ok(!out.includes("Nada coincide."));
});

/* La lista vacía que ES la pantalla: el título y el dibujo llegan al `Empty`, y vacía por el
   recorte lleva los suyos. */
test("el título y el dibujo declarados llegan al vacío, cada uno en su situación", () => {
  const out = draw(
    <ListView<Fila>
      items={[]}
      keyOf={(one) => one.id}
      row={fila}
      empty={{
        title: "Todavía no tenés pedidos",
        sentence: "Cuando compres, aparecen acá.",
        illustration: <svg data-art="" />,
        whenFiltered: { title: "Nada con ese nombre", sentence: "Quitá un filtro." },
      }}
    />,
  );
  assert.ok(out.includes("Todavía no tenés pedidos"));
  assert.ok(out.includes('data-art=""'));
  const filtered = draw(
    <ListView<Fila>
      items={[]}
      keyOf={(one) => one.id}
      row={fila}
      filtered
      empty={{
        title: "Todavía no tenés pedidos",
        sentence: "Cuando compres, aparecen acá.",
        whenFiltered: { title: "Nada con ese nombre", sentence: "Quitá un filtro." },
      }}
    />,
  );
  assert.ok(filtered.includes("Nada con ese nombre"));
  assert.ok(!filtered.includes("Todavía no tenés pedidos"));
});
