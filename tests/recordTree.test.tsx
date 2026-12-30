import assert from "node:assert/strict";

import { DensityProvider } from "@sincpro/web-ui/foundations/density";
import { Metric } from "@sincpro/web-ui/primitives/value/Metric";
import { Record } from "@sincpro/web-ui/views/record/Record";
import { readRecord } from "@sincpro/web-ui/views/record/recordTree";
import { Wallet } from "lucide-react";
import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * LO QUE DICE EL ÁRBOL DE UN REGISTRO, leído sin dibujarlo: qué es de la barra, qué va en el
 * papel y en qué orden.
 */

const words = (nodes: readonly ReactNode[]) =>
  nodes.map((node) =>
    isValidElement<{ children?: ReactNode }>(node) ? node.props.children : node,
  );

test("lo que no está escrito no está", () => {
  const { rail, paper, activity } = readRecord(undefined);
  assert.equal(rail.surface, "canvas");
  assert.deepEqual(
    [rail.crumbs, rail.pager, rail.reload, rail.actions, rail.dock, rail.status],
    [undefined, undefined, undefined, undefined, undefined, undefined],
  );
  assert.deepEqual([rail.smart, paper.facts, paper.pages, paper.notices], [[], [], [], []]);
  assert.equal(activity, undefined);
});

test("la barra dice dónde estoy y qué se puede hacer", () => {
  const { rail } = readRecord(
    <Record.Rail surface="chrome">
      <>
        <Record.Pager index={12} total={80} />
        <Record.Status stages={[{ id: "draft", label: "Borrador" }]} current="draft" />
      </>
      <Record.Smart links={[{ icon: Wallet, label: "pagos", count: 2 }]} />
      <Record.Actions>Registrar pago</Record.Actions>
    </Record.Rail>,
  );
  assert.equal(rail.surface, "chrome");
  assert.equal(rail.pager?.index, 12);
  assert.equal(rail.status?.current, "draft");
  assert.equal(rail.smart[0]?.label, "pagos");
  assert.equal(rail.actions, "Registrar pago");
});

/** The words of a record as they are read, top to bottom. */
const read = (record: ReactNode) =>
  renderToStaticMarkup(record)
    .replace(/<[^>]+>/g, "|")
    .split("|")
    .filter((word) => word.trim() !== "");

const debt = (
  <Record.Metrics label="Estado de cuenta">
    <Metric label="Debe" value="Bs 75,00" />
  </Record.Metrics>
);

test("the metrics of a record are read under its counters and its state, before the form", () => {
  const words = read(
    <Record identity={{ title: "Juan Pérez" }} placement="page">
      <Record.Rail>
        {debt}
        <Record.Smart links={[{ icon: Wallet, label: "cuotas", count: 3 }]} />
        <Record.Status stages={[{ id: "active", label: "Activo" }]} current="active" />
      </Record.Rail>
      <Record.Paper>
        <p>Datos personales</p>
      </Record.Paper>
    </Record>,
  );
  const places = ["cuotas", "Activo", "Bs 75,00", "Juan Pérez", "Datos personales"].map(
    (word) => words.indexOf(word),
  );
  assert.ok(places.every((place) => place >= 0));
  assert.deepEqual(
    places,
    [...places].sort((one, other) => one - other),
  );
});

test("without a rail — the peek — the metrics go with the record", () => {
  const words = read(
    <DensityProvider value="compact">
      <Record identity={{ title: "Juan Pérez" }}>
        <Record.Rail>{debt}</Record.Rail>
        <Record.Paper>
          <p>Datos personales</p>
        </Record.Paper>
      </Record>
    </DensityProvider>,
  );
  assert.ok(words.indexOf("Bs 75,00") >= 0);
  assert.ok(words.indexOf("Bs 75,00") < words.indexOf("Datos personales"));
});

test("el orden de lectura es el de la pantalla: arriba y abajo del cuaderno", () => {
  const { paper } = readRecord(
    <Record.Paper>
      <p>encabezado</p>
      <Record.Pages current="b" onChange={() => {}}>
        <Record.Page id="a" label="Líneas">
          líneas
        </Record.Page>
        <Record.Page id="b" label="Pagos">
          pagos
        </Record.Page>
      </Record.Pages>
      <p>pie</p>
    </Record.Paper>,
  );
  assert.deepEqual(words(paper.above), ["encabezado"]);
  assert.deepEqual(words(paper.below), ["pie"]);
  assert.deepEqual(
    paper.pages.map((page) => page.id),
    ["a", "b"],
  );
  assert.equal(paper.notebook?.current, "b");
});

test("sin cuaderno el papel es sus hijos en orden", () => {
  const { paper } = readRecord(
    <Record.Paper>
      <p>uno</p>
      <p>dos</p>
    </Record.Paper>,
  );
  assert.deepEqual(words(paper.above), []);
  assert.deepEqual(words(paper.below), ["uno", "dos"]);
});

/* Un aviso es del registro se escriba donde se escriba, y lo que nadie previó va en el papel. */
test("lo suelto va en el papel, y un aviso de arriba también es del registro", () => {
  const { paper } = readRecord(
    <>
      <Record.Notice tone="warn">Falta el NIT</Record.Notice>
      <p>suelto</p>
      <Record.Paper>
        <Record.Notice tone="bad">Anulada</Record.Notice>
        <p>cuerpo</p>
      </Record.Paper>
    </>,
  );
  assert.deepEqual(
    paper.notices.map((notice) => notice.tone),
    ["bad", "warn"],
  );
  assert.deepEqual(words(paper.below), ["cuerpo", "suelto"]);
});
