import {
  Button,
  type ColumnLayout,
  type DataColumn,
  List,
  useSelection,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import type { Item } from "./shared";
import { COLUMNAS as CORTAS, filaDe, ITEMS } from "./shared";

const meta: Meta<typeof List<Item>> = {
  tags: ["screen"],
  title: "4 · Vistas/Lista/Columnas de cada uno",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "La lista que se lee todo el día se lee a la manera de cada uno: qué columnas, en qué orden, cuáles quedan a la vista y de qué ancho.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof List<Item>>;

/** Más columnas de las que entran: la lista de quien cierra el mes. */
const COLUMNAS: DataColumn<Item>[] = [
  { id: "name", header: "pedido", value: (item) => item.number },
  { id: "customer", header: "cliente", value: (item) => item.customer },
  { id: "salesperson", header: "vendedor", value: (item) => item.salesperson },
  { id: "date", header: "fecha", value: (item) => item.date, optional: true },
  ...CORTAS.filter((columna) => columna.id !== "name"),
];

const encabezados = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole("columnheader")
    .map((th) => th.textContent)
    .filter((nombre) => nombre !== "");

const borde = (canvasElement: HTMLElement, columna: string) =>
  canvasElement.querySelector<HTMLElement>(
    `[data-ui="table.column-edge"][data-column="${columna}"]`,
  )!;

const anchoDe = (borde: HTMLElement) =>
  Math.round(borde.closest("th")!.getBoundingClientRect().width);

/** Arrastra el borde de una columna, como el mouse: apretar, mover en dos pasos, soltar. */
async function arrastrar(borde: HTMLElement, pixeles: number) {
  const caja = borde.getBoundingClientRect();
  const y = caja.top + caja.height / 2;
  const con = { pointerId: 1, button: 0, bubbles: true, clientY: y };
  /* La captura del puntero pide un puntero de verdad: el de la prueba no lo es. */
  borde.setPointerCapture = () => {};
  await fireEvent.pointerDown(borde, { ...con, clientX: caja.left });
  await fireEvent.pointerMove(borde, { ...con, clientX: caja.left + pixeles / 2 });
  await fireEvent.pointerMove(borde, { ...con, clientX: caja.left + pixeles });
  await fireEvent.pointerUp(borde, { ...con, clientX: caja.left + pixeles });
}

/**
 * **Cada uno arma sus columnas** (`List.Table arrangeable`). El panel «Columnas» las muestra o
 * esconde, las ordena con el asa —arrastrando, o Alt + ↑ / ↓— y fija las que tienen que quedar a
 * la vista. El ancho se cambia arrastrando el borde del encabezado; un doble clic lo devuelve al
 * de su contenido, y desde el teclado es Alt + ← / → en el asa del panel.
 *
 * Lo que cambió es un valor (`columnLayout`) —el orden, los anchos, las fijas, las que escondió y
 * las que trajo—: la aplicación lo guarda con la vista y lo vuelve a dar. Sólo dice lo que la
 * persona cambió, así que una columna nueva aparece igual en su lugar.
 */
export const ArmarLasColumnas: Story = {
  render: function Render() {
    const [layout, setLayout] = useState<ColumnLayout>({});
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List items={ITEMS} keyOf={(item) => item.id} present="table" onOpen={() => {}}>
          <List.Bar>
            <List.Identity title="Pedidos" />
          </List.Bar>
          <List.Rows row={filaDe} />
          <List.Table
            columns={COLUMNAS}
            columnLayout={layout}
            onColumnLayoutChange={setLayout}
          />
        </List>
        <output aria-label="Lo que se guarda" className="px-4 py-2 text-meta text-muted">
          {JSON.stringify(layout)}
        </output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const guardado = () =>
      JSON.parse(
        canvas.getByLabelText("Lo que se guarda").textContent ?? "{}",
      ) as ColumnLayout;
    /* La letra que llega tarde cambia los anchos: se mide con la que queda. */
    await document.fonts.ready;
    const alPrincipio = encabezados(canvasElement);
    const [primera, segunda, tercera] = COLUMNAS;

    /* El ancho: se arrastra el borde y la columna queda de ese ancho, no de uno parecido. */
    /* A medio píxel: el navegador reparte lo que sobra en fracciones. */
    const casi = (ancho: number | undefined, quiere: number) =>
      expect(Math.abs((ancho ?? 0) - quiere)).toBeLessThanOrEqual(1);
    const antes = anchoDe(borde(canvasElement, segunda!.id));
    await arrastrar(borde(canvasElement, segunda!.id), 90);
    await waitFor(() => casi(guardado().widths?.[segunda!.id], antes + 90));
    await waitFor(() => casi(anchoDe(borde(canvasElement, segunda!.id)), antes + 90));

    /* Más angosta que su contenido: se corta, no se monta sobre la de al lado. */
    await arrastrar(borde(canvasElement, segunda!.id), -900);
    await waitFor(() => expect(guardado().widths?.[segunda!.id]).toBe(48));
    await waitFor(() => expect(anchoDe(borde(canvasElement, segunda!.id))).toBe(48));

    /* Doble clic: el ancho de su contenido. */
    await userEvent.dblClick(borde(canvasElement, segunda!.id));
    await waitFor(() => expect(guardado().widths).toEqual({}));
    await waitFor(() => casi(anchoDe(borde(canvasElement, segunda!.id)), antes));

    /* El orden, desde el teclado: la tercera sube a primera. */
    await userEvent.click(canvas.getByRole("button", { name: "columnas" }));
    const panel = within(await body.findByRole("dialog", { name: "columnas" }));
    const asa = panel.getByRole("button", { name: `Mover ${tercera!.header}` });
    asa.focus();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() =>
      expect(encabezados(canvasElement).slice(0, 3)).toEqual([
        primera!.header,
        tercera!.header,
        segunda!.header,
      ]),
    );
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() => expect(encabezados(canvasElement)[0]).toBe(tercera!.header));

    /* El ancho, desde el mismo asa: se dice cuánto quedó. */
    await userEvent.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await expect(
      await panel.findByText(`${tercera!.header}: 176 píxeles`),
    ).toBeInTheDocument();

    /* Fijar la primera la pone adelante de todo. */
    await userEvent.click(
      panel.getByRole("button", {
        name: `Dejar ${primera!.header} a la vista, a la izquierda`,
      }),
    );
    await waitFor(() => expect(encabezados(canvasElement)[0]).toBe(primera!.header));
    await expect(guardado().pinned).toEqual([primera!.id]);

    /* Esconder una la saca de la tabla y queda dicho en el mismo valor, sin las demás. */
    await userEvent.click(panel.getByRole("checkbox", { name: "Mostrar fecha" }));
    await waitFor(() => expect(encabezados(canvasElement)).not.toContain("fecha"));
    await expect(guardado().hidden).toEqual(["date"]);

    /* Y todo vuelve a como el código las escribió. */
    await userEvent.click(
      panel.getByRole("button", { name: "Volver a las columnas originales" }),
    );
    await waitFor(() => expect(encabezados(canvasElement)).toEqual(alPrincipio));
    await expect(guardado()).toEqual({});
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
  },
};

/**
 * **Elegir cuáles, sin moverlas** (`arrangeable={false}`). Una lista chica dentro de un registro no
 * se arma: se esconde lo que estorba. Lo que se guarda es el mismo valor, con menos cosas que decir.
 */
export const SoloCualesSeVen: Story = {
  render: function Render() {
    const [layout, setLayout] = useState<ColumnLayout>({});
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List items={ITEMS} keyOf={(item) => item.id} present="table" onOpen={() => {}}>
          <List.Bar>
            <List.Identity title="Pedidos" />
          </List.Bar>
          <List.Rows row={filaDe} />
          <List.Table
            columns={COLUMNAS}
            arrangeable={false}
            columnLayout={layout}
            onColumnLayoutChange={setLayout}
          />
        </List>
        <output aria-label="Lo que se guarda" className="px-4 py-2 text-meta text-muted">
          {JSON.stringify(layout)}
        </output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: "columnas" }));
    await userEvent.click(await body.findByRole("menuitem", { name: "fecha" }));
    await waitFor(() => expect(encabezados(canvasElement)).not.toContain("fecha"));
    await expect(canvas.getByLabelText("Lo que se guarda")).toHaveTextContent(
      '{"hidden":["date"]}',
    );
    /* Ni el panel ofrece moverlas, ni el encabezado un borde que arrastrar. */
    await expect(body.queryByRole("button", { name: /^Mover / })).toBeNull();
    await expect(
      canvasElement.querySelector('[data-ui="table"] thead [role="separator"]'),
    ).toBeNull();
  },
};

/**
 * **Con columnas fijas, el resto pasa por debajo.** La lista vuelve como la persona la dejó: el
 * número y el cliente quedan a la izquierda, con la casilla de la fila, mientras los importes se
 * recorren hacia el costado. El encabezado, el pie y los grupos acompañan.
 */
export const ConColumnasFijas: Story = {
  render: function Render() {
    const selection = useSelection(ITEMS.map((item) => item.id));
    return (
      <div className="flex h-dvh max-w-2xl flex-col bg-ground">
        <List
          items={ITEMS}
          keyOf={(item) => item.id}
          present="table"
          selection={selection}
          onOpen={() => {}}
        >
          <List.Bar>
            <List.Identity title="Pedidos" />
          </List.Bar>
          <List.Rows row={filaDe} />
          <List.Table
            columns={COLUMNAS}
            totals
            columnLayout={{
              pinned: [COLUMNAS[0]!.id, COLUMNAS[1]!.id],
              widths: { [COLUMNAS[1]!.id]: 150 },
            }}
          />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const tabla = canvasElement.querySelector<HTMLElement>('[data-ui="table"]')!;
    const caja = tabla.closest<HTMLElement>(".overflow-auto")!;
    await waitFor(() => expect(caja.scrollWidth).toBeGreaterThan(caja.clientWidth + 100));
    const celda = (fila: number, columna: number) =>
      tabla.querySelectorAll("tbody tr")[fila]!.children[columna] as HTMLElement;
    const lugar = (elemento: HTMLElement) =>
      Math.round(elemento.getBoundingClientRect().left);
    const quietas = [0, 1, 2].map((columna) => lugar(celda(0, columna)));
    const seMueve = lugar(celda(0, 3));

    caja.scrollLeft = 120;
    await waitFor(() => expect(lugar(celda(0, 3))).toBeLessThan(seMueve - 100));
    /* La casilla, el número y el cliente no se movieron; tampoco su encabezado ni su total. */
    await expect([0, 1, 2].map((columna) => lugar(celda(0, columna)))).toEqual(quietas);
    const encabezado = tabla.querySelector("thead tr")!.children[2] as HTMLElement;
    const pie = tabla.querySelector("tfoot tr")!.children[2] as HTMLElement;
    await expect([lugar(encabezado), lugar(pie)]).toEqual([quietas[2], quietas[2]]);
    /* Y lo que pasa por debajo no se ve: la celda fija tiene fondo propio. */
    const { left, top, height } = celda(0, 2).getBoundingClientRect();
    const encima = document.elementFromPoint(left + 20, top + height / 2);
    await expect(celda(0, 2).contains(encima)).toBe(true);
    await expect(getComputedStyle(celda(0, 2)).backgroundColor).not.toMatch(/, 0\)|\/ 0/);
  },
};

const VISTAS: Readonly<Record<string, ColumnLayout>> = {
  "La mía": { order: ["customer", "name", "salesperson"] },
  /* Guardada sin la fecha: las que se agreguen después aparecen igual. */
  "Cierre del mes": { order: ["salesperson", "name", "customer"], hidden: ["date"] },
};

/**
 * **Otra vista guardada empieza como se guardó.** Sin quien guarde lo que se mueve, la tabla lo
 * recuerda mientras está en pantalla; elegir otra vista trae las columnas de esa, y volver a
 * dibujar la misma no deshace lo que la persona acomodó.
 */
export const OtraVistaGuardada: Story = {
  render: function Render() {
    const [vista, setVista] = useState("La mía");
    const [veces, setVeces] = useState(0);
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List items={ITEMS} keyOf={(item) => item.id} present="table" onOpen={() => {}}>
          <List.Bar>
            <List.Identity title="Pedidos" />
            <List.Actions>
              <Button size="sm" onClick={() => setVista("Cierre del mes")}>
                Cierre del mes
              </Button>
              <Button size="sm" onClick={() => setVeces(veces + 1)}>
                Actualizar ({veces})
              </Button>
            </List.Actions>
          </List.Bar>
          <List.Rows row={filaDe} />
          <List.Table columns={COLUMNAS} arrangeable columnLayout={{ ...VISTAS[vista] }} />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const primeras = () => encabezados(canvasElement).slice(0, 2);
    await waitFor(() => expect(primeras()).toEqual(["cliente", "pedido"]));
    await userEvent.click(canvas.getByRole("button", { name: /columnas/ }));
    const panel = within(await body.findByRole("dialog", { name: "columnas" }));
    panel.getByRole("button", { name: "Mover pedido" }).focus();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    await waitFor(() => expect(primeras()).toEqual(["pedido", "cliente"]));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());

    await userEvent.click(canvas.getByRole("button", { name: "Actualizar (0)" }));
    await canvas.findByRole("button", { name: "Actualizar (1)" });
    await expect(primeras()).toEqual(["pedido", "cliente"]);

    await userEvent.click(canvas.getByRole("button", { name: "Cierre del mes" }));
    await waitFor(() => expect(primeras()[0]).toBe("vendedor"));
    await expect(encabezados(canvasElement)).not.toContain("fecha");
  },
};
