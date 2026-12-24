import assert from "node:assert/strict";

import { SPANISH_COPY, SPANISH_COPY_TU } from "@sincpro/web-ui/foundations/copy.es";
import { test } from "vitest";

/**
 * LA VOZ, una por pantalla.
 *
 * La tabla en español está en vos («Elegí», «podés»), como se escribe en Argentina y Uruguay;
 * la de tú («Elige», «puedes») es la del resto de la región. Una aplicación elige una — y la
 * misma en el framework y el composer —: una frase en vos al lado de otra en tú se lee como dos
 * autores. Esta prueba dice qué palabras son de vos, y que ninguna quedó en la tabla de tú.
 */

/** Every sentence of a table, its sections walked. */
function sentences(table: unknown): string[] {
  if (typeof table === "string") return [table];
  if (typeof table !== "object" || table === null) return [];
  return Object.values(table).flatMap(sentences);
}

/** Words that tell a person what to do in vos: an imperative stressed on its end («Elegí»,
 *  «Soltá», «Probá») — with a pronoun after it too («Soltalos», «Abrilo», «movela») — and the
 *  present that ends in -és («podés»). Words that end the same and are no verb are left out. */
const NOT_VOS = new Set([
  "está",
  "esté",
  "acá",
  "así",
  "qué",
  "sí",
  "aquí",
  "allá",
  "más",
  "también",
  "además",
  "después",
  "todavía",
  "quizá",
  "menú",
  "ahí",
  "aún",
  "según",
  "algún",
  "ningún",
  "país",
  "atrás",
  "jamás",
  "café",
]);
function vosIn(sentence: string): string[] {
  const words = sentence.toLowerCase().match(/[a-záéíóúñ]+/g) ?? [];
  return words.filter(
    (word) =>
      (/[áéí]$/.test(word) && !NOT_VOS.has(word)) ||
      /^(tenés|podés|querés|sabés|hacés|tocás)$/.test(word) ||
      /^(arrastrala|soltalos|soltala|elegilos|elegila|elegilo|pegala|movela|abrilo|descargalo|guardalo|descartalo|probalo)$/.test(
        word,
      ),
  );
}

test("la tabla en vos dice en vos lo que se pide — si no, esta prueba no prueba nada", () => {
  const vos = sentences(SPANISH_COPY).flatMap(vosIn);
  assert.ok(vos.length > 20, `encontró sólo ${vos.length} palabras en vos`);
});

test("la tabla en tú no tiene ni una palabra en vos", () => {
  const left = sentences(SPANISH_COPY_TU).filter((one) => vosIn(one).length > 0);
  assert.deepEqual(left, []);
});

test("la tabla en tú es la misma tabla: lo que no se le pide a nadie no cambia", () => {
  const vos = sentences(SPANISH_COPY);
  const tu = sentences(SPANISH_COPY_TU);
  assert.equal(tu.length, vos.length);
});
