import {
  DensityProvider,
  Field,
  FormModeProvider,
  Tree,
  type TreeItem,
  TreePicker,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Boxes, Hammer, Package, PaintBucket, Plug, Warehouse } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/* ==================================================================== *
 *  THE DATA — a chart of accounts with its balances, product categories, and
 *  the locations of a warehouse. Records whose place is part of what they are.
 * ==================================================================== */

/* The groups are VIEW accounts: they total the ones below and take no entries, so they are
   `disabled` — they fold and show their balance, but a journal line cannot be posted to them. */
const PLAN: TreeItem[] = [
  {
    id: "1",
    label: "1 Activo",
    meta: "Bs. 1.524.380,40",
    disabled: true,
    children: [
      {
        id: "1.1",
        label: "1.1 Activo corriente",
        meta: "Bs. 981.204,90",
        disabled: true,
        children: [
          { id: "1.1.01", label: "1.1.01 Caja", meta: "Bs. 4.500,00" },
          { id: "1.1.02", label: "1.1.02 Bancos", meta: "Bs. 386.120,50" },
          { id: "1.1.03", label: "1.1.03 Cuentas por cobrar", meta: "Bs. 412.330,40" },
          { id: "1.1.04", label: "1.1.04 Inventarios", meta: "Bs. 178.254,00" },
        ],
      },
      {
        id: "1.2",
        label: "1.2 Activo no corriente",
        meta: "Bs. 543.175,50",
        disabled: true,
        children: [
          { id: "1.2.01", label: "1.2.01 Muebles y enseres", meta: "Bs. 48.900,00" },
          { id: "1.2.02", label: "1.2.02 Vehículos", meta: "Bs. 412.000,00" },
          { id: "1.2.03", label: "1.2.03 Equipos de computación", meta: "Bs. 82.275,50" },
        ],
      },
    ],
  },
  {
    id: "2",
    label: "2 Pasivo",
    meta: "Bs. 612.040,00",
    disabled: true,
    children: [
      {
        id: "2.1",
        label: "2.1 Pasivo corriente",
        meta: "Bs. 612.040,00",
        disabled: true,
        children: [
          { id: "2.1.01", label: "2.1.01 Cuentas por pagar", meta: "Bs. 301.440,00" },
          { id: "2.1.02", label: "2.1.02 Impuestos por pagar", meta: "Bs. 96.600,00" },
          { id: "2.1.03", label: "2.1.03 Sueldos por pagar", meta: "Bs. 214.000,00" },
        ],
      },
    ],
  },
  {
    id: "3",
    label: "3 Patrimonio",
    meta: "Bs. 912.340,40",
    disabled: true,
    children: [
      { id: "3.1.01", label: "3.1.01 Capital social", meta: "Bs. 700.000,00" },
      { id: "3.1.02", label: "3.1.02 Resultados acumulados", meta: "Bs. 212.340,40" },
    ],
  },
];

const CATEGORIAS: TreeItem[] = [
  {
    id: "construccion",
    label: "Construcción",
    icon: Hammer,
    meta: "412",
    children: [
      { id: "construccion.cementos", label: "Cementos", meta: "18" },
      {
        id: "construccion.fierros",
        label: "Fierros y aceros",
        meta: "64",
        children: [
          { id: "construccion.fierros.corrugado", label: "Fierro corrugado", meta: "22" },
          { id: "construccion.fierros.perfiles", label: "Perfiles", meta: "42" },
        ],
      },
      { id: "construccion.ladrillos", label: "Ladrillos y bloques", meta: "37" },
    ],
  },
  {
    id: "electricidad",
    label: "Electricidad",
    icon: Plug,
    meta: "286",
    children: [
      { id: "electricidad.cables", label: "Cables", meta: "120" },
      { id: "electricidad.tableros", label: "Tableros", meta: "31" },
    ],
  },
  {
    id: "pinturas",
    label: "Pinturas",
    icon: PaintBucket,
    meta: "97",
    children: [
      { id: "pinturas.latex", label: "Látex", meta: "40" },
      { id: "pinturas.esmaltes", label: "Esmaltes", meta: "57" },
    ],
  },
  { id: "varios", label: "Varios", icon: Package, meta: "15" },
];

const UBICACIONES: TreeItem[] = [
  {
    id: "CEN",
    label: "Almacén Central",
    icon: Warehouse,
    children: [
      {
        id: "CEN/A",
        label: "Pasillo A",
        children: [
          { id: "CEN/A/01", label: "Estante A-01", meta: "82 %" },
          { id: "CEN/A/02", label: "Estante A-02", meta: "40 %" },
        ],
      },
      {
        id: "CEN/B",
        label: "Pasillo B",
        children: [{ id: "CEN/B/01", label: "Estante B-01", meta: "100 %" }],
      },
      { id: "CEN/REC", label: "Recepción", icon: Boxes, meta: "12 %" },
    ],
  },
  {
    id: "ALT",
    label: "Almacén El Alto",
    icon: Warehouse,
    children: [{ id: "ALT/01", label: "Patio de fierros", meta: "65 %" }],
  },
];

const NOMBRES = new Map(
  [...PLAN, ...CATEGORIAS, ...UBICACIONES].flatMap(function all(item): [string, string][] {
    return [[item.id, item.label], ...(item.children ?? []).flatMap(all)];
  }),
);

const meta = {
  title: "2 · Primitivas/Valores/Árbol",
  component: Tree,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Una jerarquía de REGISTROS que se lee y de la que se elige: el plan de cuentas, las categorías de productos, las ubicaciones de un almacén. Cada fila es un registro con su cifra a la derecha (un saldo, una cantidad); los grupos se pliegan. No es el menú de la aplicación — para eso está `NavigationTree`. El teclado es el de React Aria: flechas para recorrer, → abre un grupo y ← lo pliega, y escribir el nombre salta a la fila.",
      },
    },
  },
} satisfies Meta<typeof Tree>;

export default meta;
type Story = StoryObj<typeof meta>;

/** El plan de cuentas con sus saldos. Las cuentas de grupo suman las de abajo y no reciben
 *  asientos, así que no se eligen — pero se pliegan y dicen su saldo igual. Hacé doble clic o
 *  Enter en una cuenta para abrirla; probá escribir «ban» para saltar a Bancos. */
export const PlanDeCuentas: Story = {
  args: { items: PLAN, label: "Plan de cuentas" },
  render: function Render() {
    const [abierta, setAbierta] = useState<string | null>(null);
    const [cuenta, setCuenta] = useState<string[]>(["1.1.02"]);
    return (
      <div className="flex max-w-xl flex-col gap-2">
        <div className="rounded-box border border-line bg-surface p-2">
          <Tree
            items={PLAN}
            label="Plan de cuentas"
            defaultExpanded={["1", "1.1", "2"]}
            selectionMode="single"
            selected={cuenta}
            onSelectedChange={setCuenta}
            onAction={setAbierta}
          />
        </div>
        <p className="text-micro text-muted">
          {abierta === null
            ? "Ninguna cuenta abierta todavía."
            : `Abriste «${NOMBRES.get(abierta) ?? abierta}».`}
        </p>
      </div>
    );
  },
};

/** Elegir UNA categoría para un producto: un clic elige, y la fila elegida lo dice con el tinte
 *  y con la marca — no con el color solo. */
export const CategoriasDeProductos: Story = {
  args: { items: CATEGORIAS, label: "Categorías de productos" },
  render: function Render() {
    const [categoria, setCategoria] = useState<string[]>(["construccion.fierros.corrugado"]);
    return (
      <div className="flex max-w-md flex-col gap-2">
        <div className="rounded-box border border-line bg-surface p-2">
          <Tree
            items={CATEGORIAS}
            label="Categorías de productos"
            defaultExpanded={["construccion", "construccion.fierros"]}
            selectionMode="single"
            selected={categoria}
            onSelectedChange={setCategoria}
          />
        </div>
        <p className="text-micro text-muted">
          Categoría: {categoria.map((id) => NOMBRES.get(id) ?? id).join(", ") || "ninguna"}
        </p>
      </div>
    );
  },
};

/** Varias ubicaciones a la vez — para un conteo de inventario, por ejemplo. Con muchas, cada
 *  fila lleva su casilla: el clic en la fila abre o pliega, la casilla es la que elige. En un
 *  panel angosto la densidad compacta aprieta las filas sin tocar el árbol. */
export const UbicacionesCompacto: Story = {
  args: { items: UBICACIONES, label: "Ubicaciones" },
  render: function Render() {
    const [ubicaciones, setUbicaciones] = useState<string[]>(["CEN/A/01", "CEN/A/02"]);
    return (
      <div className="flex max-w-sm flex-col gap-2">
        <div className="rounded-box border border-line bg-surface p-2">
          <DensityProvider value="compact">
            <Tree
              items={UBICACIONES}
              label="Ubicaciones a contar"
              defaultExpanded={["CEN", "CEN/A"]}
              selectionMode="multiple"
              selected={ubicaciones}
              onSelectedChange={setUbicaciones}
            />
          </DensityProvider>
        </div>
        <p className="text-micro text-muted">
          {ubicaciones.length} ubicaciones elegidas para el conteo.
        </p>
      </div>
    );
  },
};

/** Sin registros, el árbol lo dice con la tabla de textos — o con lo que la pantalla le pase,
 *  si tiene algo más cercano a su dominio que decir. */
export const Vacio: Story = {
  args: { items: [], label: "Categorías de productos" },
  render: () => (
    <div className="flex max-w-md flex-col gap-3">
      <div className="rounded-box border border-line bg-surface p-2">
        <Tree items={[]} label="Categorías de productos" />
      </div>
      <div className="rounded-box border border-line bg-surface p-2">
        <Tree
          items={[]}
          label="Ubicaciones"
          empty="Este almacén todavía no tiene ubicaciones."
        />
      </div>
    </div>
  ),
};

/**
 * **Elegir por su lugar** (`TreePicker`): la cuenta de una línea, la categoría de un producto, el
 * lugar del almacén. En una lista plana «Otros» aparece once veces; acá se elige por dónde está.
 * Lo que la búsqueda encuentra se lee debajo de sus grupos y Enter toma el primero; una cuenta de
 * grupo se abre pero no se elige. El campo dice el camino, salvo que el nombre ya lo diga
 * (`path={false}`, un código contable).
 */
export const ElegirEnUnFormulario: StoryObj = {
  render: function Render() {
    const [cuenta, setCuenta] = useState<string | null>(null);
    const [categoria, setCategoria] = useState<string | null>(
      "construccion.fierros.perfiles",
    );
    return (
      <div className="flex h-112 max-w-md flex-col gap-4 rounded-box border border-line bg-surface p-4">
        <Field label="Cuenta" required>
          <TreePicker items={PLAN} value={cuenta} onChange={setCuenta} path={false} />
        </Field>
        <Field label="Categoría">
          <TreePicker
            items={CATEGORIAS}
            value={categoria}
            onChange={setCategoria}
            onClear={() => setCategoria(null)}
          />
        </Field>
        <FormModeProvider value="read">
          <Field label="Categoría, en lectura">
            <TreePicker items={CATEGORIAS} value={categoria} />
          </Field>
        </FormModeProvider>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const cerrado = () => waitFor(() => expect(body.queryByRole("dialog")).toBeNull());

    /* Buscar sin acentos: aparece bajo sus grupos, y Enter toma el primero que se puede elegir. */
    await userEvent.click(canvas.getByRole("button", { name: /^Cuenta / }));
    const buscar = await body.findByRole("searchbox", { name: "Buscar" });
    await waitFor(() => expect(buscar).toHaveFocus());
    await userEvent.type(buscar, "vehiculos");
    await waitFor(() =>
      expect(body.getAllByRole("row").map((fila) => fila.getAttribute("aria-level"))).toEqual(
        ["1", "2", "3"],
      ),
    );
    await userEvent.keyboard("{Enter}");
    await cerrado();
    const cuenta = canvas.getByRole("button", { name: /^Cuenta .*1\.2\.02 Vehículos/ });
    await expect(cuenta).toHaveFocus();

    /* Vuelve a abrir en su lugar. Las flechas recorren sin elegir; Enter elige. */
    await userEvent.click(cuenta);
    const elegida = await body.findByRole("row", { name: /1\.2\.02/ });
    await expect(elegida).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(elegida).toHaveFocus());
    await userEvent.keyboard("{ArrowUp}");
    await expect(body.getByRole("row", { name: /1\.2\.01/ })).toHaveFocus();
    await expect(body.getByRole("dialog")).toBeVisible();
    await expect(elegida).toHaveAttribute("aria-selected", "true");

    /* Una cuenta de grupo no se elige: se abre. */
    await userEvent.click(body.getByText("2 Pasivo"));
    await expect(body.getByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await cerrado();
    await expect(cuenta).toHaveTextContent("1.2.02 Vehículos");
  },
};

/**
 * **Una cuenta que ya no está.** El asiento se registró en una que después se archivó: el campo
 * dice cuál era (`valueLabel`) y se puede vaciar. Un árbol corto no trae buscador: abre con el
 * foco en la fila elegida, y las flechas andan desde ahí.
 */
export const UnaQueYaNoEsta: StoryObj = {
  render: function Render() {
    const [cuenta, setCuenta] = useState<string | null>("9.9");
    const [lugar, setLugar] = useState<string | null>("b");
    return (
      <div className="flex h-96 max-w-md flex-col gap-4 rounded-box border border-line bg-surface p-4">
        <Field label="Cuenta">
          <TreePicker
            items={PLAN}
            value={cuenta}
            valueLabel="9.9 Gastos varios (archivada)"
            onChange={setCuenta}
            onClear={() => setCuenta(null)}
            path={false}
          />
        </Field>
        <Field label="Lugar">
          <TreePicker
            items={[
              { id: "a", label: "Estante A" },
              { id: "b", label: "Estante B" },
              { id: "c", label: "Estante C" },
            ]}
            value={lugar}
            onChange={setLugar}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const cerrado = () => waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await userEvent.click(
      canvas.getByRole("button", { name: "Cuenta 9.9 Gastos varios (archivada)" }),
    );
    await userEvent.click(await body.findByRole("button", { name: "Quitar" }));
    await cerrado();
    await expect(canvas.getByRole("button", { name: "Cuenta elegí uno…" })).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Lugar Estante B" }));
    await waitFor(() => expect(body.getByRole("row", { name: "Estante B" })).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await cerrado();
    await expect(canvas.getByRole("button", { name: "Lugar Estante C" })).toBeVisible();
  },
};

const ESTANTES: readonly TreeItem[] = Array.from({ length: 60 }, (_, at) => ({
  id: String(at + 1),
  label: `Estante ${String(at + 1).padStart(2, "0")}`,
}));

/** **Abre donde está la elegida.** La número 52 de sesenta no se busca otra vez desde arriba. */
export const AbreEnLaElegida: StoryObj = {
  render: function Render() {
    const [lugar, setLugar] = useState<string | null>("52");
    return (
      <div className="flex h-96 max-w-md flex-col rounded-box border border-line bg-surface p-4">
        <Field label="Lugar">
          <TreePicker items={ESTANTES} value={lugar} onChange={setLugar} />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: "Lugar Estante 52" }));
    const elegida = await body.findByRole("row", { name: "Estante 52" });
    const ventana = body.getByRole("dialog");
    await waitFor(() => {
      const [fila, caja] = [elegida.getBoundingClientRect(), ventana.getBoundingClientRect()];
      return expect(fila.top > caja.top && fila.bottom < caja.bottom).toBe(true);
    });
  },
};
