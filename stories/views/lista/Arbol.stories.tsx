import {
  Button,
  type DataColumn,
  List,
  NumberInput,
  openToLevel,
  type SortState,
  treeRows,
  useSelection,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/* ==================================================================== *
 *  THE DATA — a chart of accounts and the parts of a product. Every row is a
 *  record of the same kind, its parent too: a parent's figures are its own,
 *  as the server says them.
 * ==================================================================== */

type Cuenta = {
  codigo: string;
  nombre: string;
  tipo: "de vista" | "de movimiento";
  debe: number;
  haber: number;
  cuelgan?: readonly Cuenta[];
};

const movimiento = (codigo: string, nombre: string, debe: number, haber: number): Cuenta => ({
  codigo,
  nombre,
  tipo: "de movimiento",
  debe,
  haber,
});

const vista = (codigo: string, nombre: string, cuelgan: readonly Cuenta[]): Cuenta => ({
  codigo,
  nombre,
  tipo: "de vista",
  debe: cuelgan.reduce((suma, cuenta) => suma + cuenta.debe, 0),
  haber: cuelgan.reduce((suma, cuenta) => suma + cuenta.haber, 0),
  cuelgan,
});

const PLAN: readonly Cuenta[] = [
  vista("1", "Activo", [
    vista("1.1", "Activo corriente", [
      movimiento("1.1.01", "Caja", 48_200, 43_700),
      movimiento("1.1.02", "Bancos", 912_400, 526_279.5),
      movimiento("1.1.03", "Cuentas por cobrar", 640_330.4, 228_000),
    ]),
    vista("1.2", "Activo no corriente", [
      movimiento("1.2.01", "Muebles y enseres", 48_900, 0),
      movimiento("1.2.02", "Vehículos", 412_000, 0),
    ]),
  ]),
  vista("2", "Pasivo", [
    vista("2.1", "Pasivo corriente", [
      movimiento("2.1.01", "Cuentas por pagar", 120_000, 421_440),
      movimiento("2.1.02", "Impuestos por pagar", 0, 96_600),
    ]),
  ]),
];

const COLUMNAS: DataColumn<Cuenta>[] = [
  {
    id: "cuenta",
    header: "cuenta",
    value: (cuenta) => `${cuenta.codigo} ${cuenta.nombre}`,
  },
  { id: "tipo", header: "tipo", value: (cuenta) => cuenta.tipo },
  {
    id: "debe",
    header: "debe",
    value: (cuenta) => cuenta.debe,
    numeric: true,
    decimals: 2,
    aggregate: "sum",
  },
  {
    id: "haber",
    header: "haber",
    value: (cuenta) => cuenta.haber,
    numeric: true,
    decimals: 2,
    aggregate: "sum",
  },
];

const claveDe = (cuenta: Cuenta) => cuenta.codigo;
const loQueCuelga = (cuenta: Cuenta) => cuenta.cuelgan;

const meta: Meta = {
  tags: ["screen"],
  title: "4 · Vistas/Lista/Filas que cuelgan de otras",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "El plan de cuentas, la lista de materiales, las tareas de una obra: cada fila es un registro, y su padre también, con las mismas columnas. No es agrupar —un grupo es un valor que las filas comparten y no es un registro— ni es `Tree`, que tiene un nombre y una cifra: acá las columnas son lo que se mira.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const filas = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll("tbody tr")].map(
    (fila) => fila.querySelector("[data-cuenta]")?.textContent ?? fila.textContent?.trim(),
  );

const abrir = (canvasElement: HTMLElement, codigo: string) =>
  within(canvasElement.querySelector(`[data-cuenta="${codigo}"]`)!.closest("tr")!).getByRole(
    "button",
    { name: "Lo que contiene" },
  );

const CON_CODIGO: DataColumn<Cuenta>[] = COLUMNAS.map((columna) =>
  columna.id === "cuenta"
    ? {
        ...columna,
        cell: (cuenta) => (
          <span data-cuenta={cuenta.codigo}>
            <span className="text-muted tabular-nums">{cuenta.codigo}</span> {cuenta.nombre}
          </span>
        ),
      }
    : columna,
);

/**
 * **El plan de cuentas, con sus columnas.** La flecha abre lo que cuelga de una cuenta, en su
 * lugar; con el teclado es → para abrir y ← para cerrar. Ordenar ordena cada nivel por dentro:
 * una cuenta nunca se va de debajo de su padre. El pie suma el primer nivel —las cuentas de vista
 * ya traen lo de abajo—, y elegir todo alcanza a las que están plegadas.
 *
 * Con cuántos niveles arranca lo dice la pantalla (`openToLevel`), y qué está abierto puede
 * guardarlo ella (`open`, `onOpenChange`) o la tabla.
 */
export const PlanDeCuentas: Story = {
  render: function Render() {
    const [abiertas, setAbiertas] = useState(() =>
      openToLevel(PLAN, claveDe, loQueCuelga, 2),
    );
    const [orden, setOrden] = useState<readonly SortState[]>([]);
    const todas = openToLevel(PLAN, claveDe, loQueCuelga);
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List
          items={PLAN}
          keyOf={claveDe}
          present="table"
          sort={orden}
          onSortChange={setOrden}
        >
          <List.Bar>
            <List.Identity title="Plan de cuentas" />
            <List.Actions>
              <Button size="sm" onClick={() => setAbiertas(todas)}>
                Abrir todo
              </Button>
              <Button size="sm" onClick={() => setAbiertas(new Set())}>
                Cerrar todo
              </Button>
            </List.Actions>
          </List.Bar>
          <List.Table
            columns={CON_CODIGO}
            totals
            tree={{ childrenOf: loQueCuelga, open: abiertas, onOpenChange: setAbiertas }}
          />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* Arranca con dos niveles a la vista. */
    await waitFor(() =>
      expect(filas(canvasElement)).toEqual([
        "1 Activo",
        "1.1 Activo corriente",
        "1.2 Activo no corriente",
        "2 Pasivo",
        "2.1 Pasivo corriente",
      ]),
    );

    /* La flecha abre en su lugar, y dice que está abierta. */
    const corriente = abrir(canvasElement, "1.1");
    await expect(corriente).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(corriente);
    await expect(abrir(canvasElement, "1.1")).toHaveAttribute("aria-expanded", "true");
    await expect(filas(canvasElement).slice(1, 5)).toEqual([
      "1.1 Activo corriente",
      "1.1.01 Caja",
      "1.1.02 Bancos",
      "1.1.03 Cuentas por cobrar",
    ]);

    /* Ordenar por debe: cada nivel por dentro, ninguna cambia de padre. */
    await userEvent.click(
      within(canvas.getByRole("columnheader", { name: /debe/ })).getByRole("button"),
    );
    await waitFor(() =>
      expect(filas(canvasElement)).toEqual([
        "2 Pasivo",
        "2.1 Pasivo corriente",
        "1 Activo",
        "1.2 Activo no corriente",
        "1.1 Activo corriente",
        "1.1.01 Caja",
        "1.1.03 Cuentas por cobrar",
        "1.1.02 Bancos",
      ]),
    );

    /* El pie suma el primer nivel: con las cuentas de abajo cada importe contaría tres veces. */
    const total = PLAN.reduce((suma, cuenta) => suma + cuenta.debe, 0);
    const enPantalla = canvasElement.querySelector("tfoot tr")!.children[2]!.textContent!;
    await expect(Number(enPantalla.replace(/\./g, "").replace(",", "."))).toBeCloseTo(total);

    /* ← cierra y → abre, sin moverse de la flecha. */
    abrir(canvasElement, "1.1").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(filas(canvasElement)).toHaveLength(5));
    await expect(abrir(canvasElement, "1.1")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(filas(canvasElement)).toHaveLength(8));

    await userEvent.click(canvas.getByRole("button", { name: "Cerrar todo" }));
    await waitFor(() => expect(filas(canvasElement)).toEqual(["2 Pasivo", "1 Activo"]));
    await userEvent.click(canvas.getByRole("button", { name: "Abrir todo" }));
    await waitFor(() => expect(filas(canvasElement)).toHaveLength(12));
  },
};

/**
 * **Lo que cuelga se pide al abrir.** Un plan de miles de cuentas no viaja entero: `hasChildren`
 * dice cuáles contienen algo, `onOpenChange` avisa cuál se abrió, y mientras llega la fila lo
 * dice. Si llega de a páginas, `countOf` y `onMore` dejan pedir las que faltan ahí mismo.
 */
export const SePideAlAbrir: Story = {
  render: function Render() {
    const DE_A = 2;
    const [traidas, setTraidas] = useState<Readonly<Record<string, readonly Cuenta[]>>>({});
    const pedir = (cuenta: Cuenta) =>
      setTimeout(
        () =>
          setTraidas((antes) => ({
            ...antes,
            [cuenta.codigo]: (cuenta.cuelgan ?? []).slice(
              0,
              (antes[cuenta.codigo]?.length ?? 0) + DE_A,
            ),
          })),
        150,
      );
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List items={PLAN} keyOf={claveDe} present="table">
          <List.Bar>
            <List.Identity title="Plan de cuentas" />
          </List.Bar>
          <List.Table
            columns={CON_CODIGO}
            tree={{
              childrenOf: (cuenta) => traidas[cuenta.codigo],
              hasChildren: (cuenta) => cuenta.tipo === "de vista",
              countOf: (cuenta) => cuenta.cuelgan?.length,
              onOpenChange: (_abiertas, { row, open }) => {
                if (open && traidas[row.codigo] === undefined) pedir(row);
              },
              onMore: pedir,
            }}
          />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(filas(canvasElement)).toEqual(["1 Activo", "2 Pasivo"]));
    await userEvent.click(abrir(canvasElement, "1"));
    await expect(await canvas.findByRole("status")).toBeVisible();
    await waitFor(() => expect(filas(canvasElement)).toContain("1.1 Activo corriente"));
    await expect(canvas.queryByRole("status")).toBeNull();

    /* Tres cuentas, de a dos: la que falta se pide debajo de su padre, no al pie de la tabla. */
    await userEvent.click(abrir(canvasElement, "1.1"));
    await waitFor(() => expect(filas(canvasElement)).toContain("1.1.02 Bancos"));
    await expect(filas(canvasElement)).not.toContain("1.1.03 Cuentas por cobrar");
    await userEvent.click(canvas.getByRole("button", { name: /1 más/ }));
    await waitFor(() =>
      expect(filas(canvasElement).slice(1, 6)).toEqual([
        "1.1 Activo corriente",
        "1.1.01 Caja",
        "1.1.02 Bancos",
        "1.1.03 Cuentas por cobrar",
        "1.2 Activo no corriente",
      ]),
    );
    await expect(canvas.queryByRole("button", { name: /1 más/ })).toBeNull();
  },
};

type Pieza = {
  id: string;
  nombre: string;
  cantidad: number;
  unidad: string;
  partes?: readonly Pieza[];
};

const PIEZA = (
  id: string,
  nombre: string,
  cantidad: number,
  unidad: string,
  partes?: readonly Pieza[],
): Pieza => ({ id, nombre, cantidad, unidad, ...(partes === undefined ? {} : { partes }) });

const ESCRITORIO: readonly Pieza[] = [
  PIEZA("tablero", "Tablero de melamina", 1, "pieza", [
    PIEZA("melamina", "Melamina 18 mm", 1.2, "m²"),
    PIEZA("canto", "Canto de PVC", 4.6, "m"),
  ]),
  PIEZA("cajonera", "Cajonera de tres cajones", 1, "pieza", [
    PIEZA("cajon", "Cajón", 3, "pieza", [
      PIEZA("frente", "Frente de cajón", 1, "pieza"),
      PIEZA("corredera", "Corredera telescópica", 2, "pieza"),
    ]),
    PIEZA("cerradura", "Cerradura", 1, "pieza"),
  ]),
  PIEZA("pata", "Pata metálica", 4, "pieza"),
];

/**
 * **La lista de materiales de un producto, y se escribe en la fila.** Un conjunto se abre en sus
 * partes, de cualquier profundidad; la cantidad se edita donde está, también tres niveles más
 * abajo. Marcar todo marca cada parte, esté a la vista o no. En el teléfono sigue siendo una
 * tabla: leída como filas sueltas dejaría de verse qué va dentro de qué.
 */
export const ListaDeMateriales: Story = {
  render: function Render() {
    const [piezas, setPiezas] = useState(ESCRITORIO);
    const selection = useSelection(
      treeRows(piezas, (pieza) => pieza.partes).map((pieza) => pieza.id),
    );
    const escribir = (nivel: readonly Pieza[], id: string, cambio: Partial<Pieza>): Pieza[] =>
      nivel.map((pieza) => ({
        ...pieza,
        ...(pieza.id === id ? cambio : {}),
        ...(pieza.partes === undefined ? {} : { partes: escribir(pieza.partes, id, cambio) }),
      }));
    return (
      <div className="flex min-h-dvh flex-col bg-ground">
        <List
          items={piezas}
          keyOf={(pieza) => pieza.id}
          present="table"
          selection={selection}
        >
          <List.Bar>
            <List.Identity title="Escritorio de oficina · lista de materiales" />
          </List.Bar>
          <List.Table<Pieza>
            columns={[
              { id: "nombre", header: "componente", value: (pieza) => pieza.nombre },
              {
                id: "cantidad",
                header: "cantidad",
                value: (pieza) => pieza.cantidad,
                numeric: true,
                decimals: 2,
                edit: {
                  render: (pieza) => (
                    <NumberInput
                      aria-label={`Cantidad de ${pieza.nombre}`}
                      value={pieza.cantidad}
                      onChange={(cantidad) =>
                        setPiezas((antes) =>
                          escribir(antes, pieza.id, { cantidad: Number(cantidad) }),
                        )
                      }
                    />
                  ),
                },
              },
              { id: "unidad", header: "unidad", value: (pieza) => pieza.unidad },
            ]}
            tree={{ childrenOf: (pieza) => pieza.partes }}
          />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fila = (nombre: string) => canvas.getByText(nombre).closest("tr")!;
    const contiene = (nombre: string) =>
      within(fila(nombre)).getByRole("button", { name: "Lo que contiene" });
    await waitFor(() => expect(canvasElement.querySelectorAll("tbody tr")).toHaveLength(3));
    /* Lo que no contiene nada no ofrece abrirse. */
    await expect(
      within(fila("Pata metálica")).queryByRole("button", { name: "Lo que contiene" }),
    ).toBeNull();
    await userEvent.click(contiene("Cajonera de tres cajones"));
    await userEvent.click(contiene("Cajón"));
    await expect(canvas.getByText("Corredera telescópica")).toBeVisible();
    /* Cada nivel, más adentro que el anterior. */
    const donde = (nombre: string) => canvas.getByText(nombre).getBoundingClientRect().left;
    await expect(donde("Cajón")).toBeGreaterThan(donde("Cajonera de tres cajones"));
    await expect(donde("Corredera telescópica")).toBeGreaterThan(donde("Cajón"));

    /* Se escribe donde está, tres niveles adentro. */
    await userEvent.click(
      within(fila("Corredera telescópica")).getByRole("button", { name: /cantidad/ }),
    );
    const cantidad = await within(document.body).findByRole("textbox", {
      name: "Cantidad de Corredera telescópica",
    });
    await userEvent.clear(cantidad);
    await userEvent.type(cantidad, "6{Enter}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(fila("Corredera telescópica").children[2]).toHaveTextContent("6,00"),
    );

    await userEvent.click(canvas.getAllByRole("checkbox")[0]!);
    /* Las nueve, también las dos del tablero que sigue plegado. */
    await expect((await canvas.findByText("elegidos")).parentElement).toHaveTextContent(
      /^9\s*elegidos/,
    );
  },
};

/**
 * **La flecha va con la cuenta, no con la primera columna.** Quien puso el saldo adelante sigue
 * abriendo desde el nombre. Y con cuántos niveles arranca se dice una vez (`defaultOpen`): de ahí en
 * más lo lleva la tabla.
 */
export const ConLasColumnasMovidas: Story = {
  render: () => (
    <div className="flex min-h-dvh flex-col bg-ground">
      <List items={PLAN} keyOf={claveDe} present="table">
        <List.Bar>
          <List.Identity title="Plan de cuentas" />
        </List.Bar>
        <List.Table
          columns={CON_CODIGO}
          columnLayout={{ order: ["debe", "cuenta", "tipo", "haber"] }}
          tree={{
            childrenOf: loQueCuelga,
            defaultOpen: openToLevel(PLAN, claveDe, loQueCuelga, 2),
          }}
        />
      </List>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(filas(canvasElement)).toHaveLength(5));
    const primera = canvasElement.querySelector("thead tr")!.children[0]!;
    await expect(primera).toHaveTextContent("debe");
    const flecha = abrir(canvasElement, "1.1");
    await expect(flecha.closest("td")!.querySelector('[data-cuenta="1.1"]')).not.toBeNull();
    await userEvent.click(flecha);
    await waitFor(() => expect(filas(canvasElement)).toHaveLength(8));
  },
};
