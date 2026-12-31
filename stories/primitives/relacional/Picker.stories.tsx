import {
  Button,
  Field,
  goToField,
  MatchedText,
  Picker,
  type PickerItem,
  Suggest,
  Tag,
  TagsField,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Building2, Package, PackageX, Truck, Warehouse, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CUSTOMER_CARDS } from "../../support/erp-people";

/* Products the way a sales line needs to see them: the name, what kind of thing it is, and
   the specs that decide — stock on hand, the price, the unit. The internal code and the
   barcode are searchable but not drawn (`haystack`). */
const PRODUCTOS: PickerItem[] = [
  {
    id: "P-1001",
    name: "Cemento Portland IP-30 — bolsa 50 kg",
    icon: Package,
    meta: "1.240 en stock · Bs. 62,00 / bolsa · Almacén Central",
    tags: <Tag>almacenable</Tag>,
    haystack: "CEM-IP30 7771234000017",
  },
  {
    id: "P-1002",
    name: "Cemento Portland IP-40 — bolsa 50 kg",
    icon: Package,
    meta: "0 en stock · Bs. 68,50 / bolsa · llegan 600 el 04/11",
    tags: <Tag tone="warn">sin stock</Tag>,
    haystack: "CEM-IP40 7771234000024",
  },
  {
    id: "P-1003",
    name: "Fierro corrugado 12 mm × 12 m",
    icon: Package,
    meta: "3.560 en stock · Bs. 74,20 / barra · Almacén El Alto",
    tags: <Tag>almacenable</Tag>,
    haystack: "FIE-12 7771234000031",
  },
  {
    id: "P-1004",
    name: "Fierro corrugado 10 mm × 12 m",
    icon: Package,
    meta: "128 en stock · Bs. 52,80 / barra · Almacén El Alto",
    tags: <Tag>almacenable</Tag>,
    haystack: "FIE-10 7771234000048",
  },
  {
    id: "P-1005",
    name: "Instalación de tablero eléctrico trifásico",
    icon: Wrench,
    meta: "Bs. 1.850,00 / servicio · 2 técnicos disponibles",
    tags: <Tag tone="info">servicio</Tag>,
    haystack: "SRV-TAB3",
  },
  {
    id: "P-1006",
    name: "Flete La Paz — Santa Cruz (camión 10 t)",
    icon: Truck,
    meta: "Bs. 4.200,00 / viaje",
    tags: <Tag tone="info">servicio</Tag>,
    haystack: "FLT-LPZ-SCZ",
  },
  {
    id: "P-1007",
    name: "Ladrillo 6 huecos 24 × 18 × 12",
    icon: Package,
    meta: "48.000 en stock · Bs. 1,15 / unidad · Almacén Central",
    tags: <Tag>almacenable</Tag>,
    haystack: "LAD-6H 7771234000055",
  },
  {
    id: "P-1008",
    name: "Pintura látex blanca — balde 18 L (importada)",
    icon: Package,
    meta: "36 en stock · Bs. 389,00 / balde · Almacén Central",
    tags: <Tag>importado</Tag>,
    haystack: "PIN-LTX-18 7891234000062",
  },
  {
    id: "P-1009",
    name: "Calamina galvanizada N.º 28 × 3,05 m",
    icon: Package,
    meta: "412 en stock · Bs. 96,40 / hoja · Almacén El Alto",
    tags: <Tag>almacenable</Tag>,
    haystack: "CAL-28 7771234000079",
  },
  {
    id: "P-1010",
    name: "Tubo PVC 4″ desagüe × 6 m",
    icon: Package,
    meta: "220 en stock · Bs. 118,00 / tubo · Almacén Central",
    tags: <Tag>almacenable</Tag>,
    haystack: "PVC-4D 7771234000086",
  },
  {
    id: "P-1011",
    name: "Arena fina (m³) — descontinuado",
    icon: PackageX,
    meta: "ya no se vende · último movimiento 12/03/2026",
    tags: <Tag tone="bad">archivado</Tag>,
    haystack: "ARE-FIN",
    disabled: true,
  },
];

const ALMACENES: PickerItem[] = [
  {
    id: "W-CEN",
    name: "Almacén Central — Av. Montes 1240, La Paz",
    icon: Warehouse,
    meta: "4.812 productos · Bs. 2.384.120,50 en inventario",
  },
  {
    id: "W-ALT",
    name: "Almacén El Alto — Zona Senkata",
    icon: Warehouse,
    meta: "1.206 productos · Bs. 918.400,00 en inventario",
  },
  {
    id: "W-SCZ",
    name: "Almacén Santa Cruz — Parque Industrial",
    icon: Warehouse,
    meta: "2.033 productos · Bs. 1.402.775,10 en inventario",
  },
  {
    id: "W-TRA",
    name: "Almacén Central — tránsito",
    icon: Truck,
    meta: "0 productos · sólo para mercadería en camino",
    tags: <Tag>virtual</Tag>,
  },
];

const meta = {
  title: "2 · Primitivas/Relacional a uno/Editar · Picker",
  component: Picker,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Many2one: se escribe en el campo y la lista flota debajo. Un `<option>` es una línea de texto: no admite dos renglones, ni etiquetas, ni un número alineado — así que elegir entre «Cemento IP-30» y «Cemento IP-40» se hacía a ciegas, y la diferencia entre los dos (uno tiene 1.240 bolsas y el otro cero) es justo lo que había que ver. El teclado es el de React Aria: flechas, Enter, Escape.",
      },
    },
  },
} satisfies Meta<typeof Picker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Customers the way an invoice needs to choose one: the face, where they are, what state
   their account is in, and the debt lined up on the right to compare. The NIT is searched,
   not drawn. */
const CLIENTES: PickerItem[] = CUSTOMER_CARDS.map((c) => ({
  id: c.taxId,
  name: c.name,
  avatar: true,
  meta: `${c.city} · ${c.phone}`,
  tags: <Tag tone={c.state.tone}>{c.state.label}</Tag>,
  aside: c.debt,
  haystack: c.taxId,
}));

/** **Personas, con sus widgets, y la búsqueda literal.** Cada cliente con su cara, su ciudad,
 *  el estado de su cuenta y la deuda alineada a la derecha. Lo escrito se MARCA en cada fila
 *  —sin importar tildes ni mayúsculas—, y si una fila está por su NIT (que no se dibuja) lo
 *  dice: «coincide 4587123018». Si nadie se llama así, «Crear «…»» lo crea con ese nombre y
 *  «Crear y editar…» abre su ficha. Elegido, el campo ofrece abrirlo: modal, y «Abrir en…». */
export const PersonasConWidgets: Story = {
  args: { items: CLIENTES },
  render: function Render() {
    const [clientes, setClientes] = useState(CLIENTES);
    const [cliente, setCliente] = useState<string>();
    const [dicho, setDicho] = useState<string | null>(null);
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Cliente">
          <Picker
            items={clientes}
            value={cliente}
            onChange={setCliente}
            onCreate={(name) => {
              const id = `nuevo-${clientes.length}`;
              setClientes((all) => [...all, { id, name, avatar: true, meta: "nuevo" }]);
              return id;
            }}
            onCreateAndEdit={(name) =>
              setDicho(`Se abriría la ficha de «${name}» en un modal`)
            }
            onBrowseAll={() => setDicho("Se abriría «Buscar más…»")}
            onOpen={(id, to) => setDicho(`Se abriría ${id} en: ${to}`)}
          />
        </Field>
        {dicho === null ? null : (
          <p role="status" className="mt-2 text-meta text-muted">
            {dicho}
          </p>
        )}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    const field = canvas.getByRole("combobox");
    await userEvent.click(field);
    /* Accents do not matter, and what was typed is marked in the row. */
    await userEvent.type(field, "ferreteria");
    const row = await page.findByRole("option", { name: /Ferretería El Progreso/ });
    await expect(row.querySelector("mark")).toHaveTextContent("Ferretería");
    /* Found by the NIT, which is not drawn: the row says so. */
    await userEvent.clear(field);
    await userEvent.type(field, "4587123");
    await expect(await page.findByText("4587123", { selector: "mark" })).toBeVisible();
    /* Nobody is called that: create it, and it is chosen. */
    await userEvent.clear(field);
    await userEvent.type(field, "Panadería Sucre");
    await userEvent.click(
      await page.findByRole("option", { name: "Crear «Panadería Sucre»" }),
    );
    await waitFor(() => expect(field).toHaveValue("Panadería Sucre"));
    await userEvent.click(canvas.getByRole("button", { name: "Abrir en un modal" }));
    await expect(canvas.getByText(/en: modal$/)).toBeVisible();
  },
};

/** **Nadie se llama así.** Lo dice arriba de lo que se puede hacer: «Crear «…»», «Crear y
 *  editar…» y «Buscar más…» solas no dicen que no se encontró nada. Y una lista sin nadie
 *  todavía no es una búsqueda que falló: sin escribir, dice que no hay nada. */
export const NadieSeLlamaAsi: Story = {
  args: { items: CLIENTES },
  render: function Render() {
    const [cliente, setCliente] = useState<string>();
    return (
      <div className="grid max-w-4xl gap-5 rounded-box border border-line bg-surface p-4 sm:grid-cols-2">
        <Field label="Cliente">
          <Picker
            items={CLIENTES}
            value={cliente}
            onChange={setCliente}
            onCreate={(name) => name}
            onCreateAndEdit={() => {}}
            onBrowseAll={() => {}}
          />
        </Field>
        <Field label="Proveedor">
          <Picker items={[]} onCreateAndEdit={() => {}} onBrowseAll={() => {}} />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    const customer = canvas.getByRole("combobox", { name: "Cliente" });
    await userEvent.click(customer);
    const record = await page.findByRole("option", { name: new RegExp(CLIENTES[0]!.name) });
    const read = getComputedStyle(within(record).getByText(CLIENTES[0]!.name)).fontSize;

    await userEvent.type(customer, "Sincronía");
    const nobody = within(await page.findByRole("group", { name: "Nada coincide." }));
    const actions = nobody.getAllByRole("option");
    await expect(actions.map((one) => one.textContent)).toEqual([
      "Crear «Sincronía»",
      "Crear y editar…",
      "Buscar más…",
    ]);
    /* What can be done is read at the size of what can be chosen. */
    await expect(getComputedStyle(nobody.getByText("Buscar más…")).fontSize).toBe(read);

    /* Escape: while one list is open, the rest of the page is hidden from who listens to it. */
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await canvas.findByRole("combobox", { name: "Proveedor" }));
    const nothing = await page.findByRole("group", { name: "Todavía no hay nada acá." });
    await expect(within(nothing).getAllByRole("option")).toHaveLength(2);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(nothing).not.toBeInTheDocument());
  },
};

/** **Lo que no se pudo crear no queda escrito.** Mientras el servidor contesta, el campo dice el
 *  nombre que se pidió; si nadie lo creó, al salir vuelve a decir lo que está elegido. */
export const NoSePudoCrear: Story = {
  args: { items: CLIENTES },
  render: function Render() {
    const [cliente, setCliente] = useState<string | undefined>(CLIENTES[0]!.id);
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Cliente">
          <Picker
            items={CLIENTES}
            value={cliente}
            onChange={setCliente}
            onCreate={() => new Promise<string>(() => {})}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole("combobox");
    await userEvent.clear(field);
    await userEvent.type(field, "Sincronía");
    await userEvent.click(
      await within(document.body).findByRole("option", { name: "Crear «Sincronía»" }),
    );
    await expect(field).toHaveValue("Sincronía");
    await userEvent.tab();
    await waitFor(() => expect(field).toHaveValue(CLIENTES[0]!.name));
  },
};

/** Abierto, con el tope de 8 y el pie que dice cuántos quedan. El campo es el buscador: no
 *  hay una fila extra de «filtrar…». Escribí «7771» y aparece por el código de barras, que
 *  no se dibuja; escribí «ip40» o «cemento» y filtra por nombre. */
export const Probar: Story = {
  args: { items: PRODUCTOS },
  render: function Render() {
    const [producto, setProducto] = useState("P-1001");
    return (
      <div className="max-w-2xl rounded-box border border-line bg-surface p-4">
        <Field
          label="Producto"
          hint="La línea de la orden de venta. El stock y el precio están a la vista para elegir sin abrir la ficha."
          required
        >
          <Picker
            items={PRODUCTOS}
            value={producto}
            onChange={setProducto}
            onOpen={() => {}}
            onBrowseAll={() => {}}
          />
        </Field>
      </div>
    );
  },
};

/** Contra un `<select>` nativo con los mismos datos: la diferencia no es estética, es
 *  cuánta información hay para decidir. */
export const ContraElSelect: Story = {
  args: { items: PRODUCTOS },
  render: function Render() {
    const [producto, setProducto] = useState("P-1002");
    return (
      <div className="grid max-w-5xl gap-5 sm:grid-cols-2">
        <div className="rounded-box border border-line bg-surface p-4">
          <Field label="Con <select>" hint="Una línea por opción. Nada más entra.">
            {({ id }) => (
              <select
                id={id}
                className="h-(--size-control-md) w-full rounded-control border border-line-strong bg-surface px-2.5 text-meta text-ink"
                defaultValue="P-1002"
              >
                {PRODUCTOS.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="rounded-box border border-line bg-surface p-4">
          <Field label="Con Picker" hint="Nombre, tipo, stock y precio. Se elige viendo.">
            <Picker
              items={PRODUCTOS}
              value={producto}
              onChange={setProducto}
              onBrowseAll={() => {}}
            />
          </Field>
        </div>
      </div>
    );
  },
};

/** Con pocas opciones el campo sigue siendo el filtro: no aparece un buscador aparte. Cuatro
 *  almacenes no justifican un segundo control — y el de tránsito, que tiene casi el mismo
 *  nombre, se distingue por lo que dice debajo. */
export const Pocas: Story = {
  args: { items: ALMACENES },
  render: function Render() {
    const [almacen, setAlmacen] = useState("");
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Almacén de origen">
          <Picker items={ALMACENES} value={almacen} onChange={setAlmacen} />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole("combobox");
    /* Written and left: the first that says it is taken, without looking for it with an arrow. */
    await userEvent.type(field, "santa");
    const [santaCruz] = await within(document.body).findAllByRole("option");
    await waitFor(() => expect(santaCruz).toHaveAttribute("data-focused", "true"));
    await userEvent.tab();
    await waitFor(() => expect(field).toHaveValue("Almacén Santa Cruz — Parque Industrial"));
    /* What nobody is called stays written after Enter, and leaving the field forgets it. */
    await userEvent.clear(field);
    await userEvent.type(field, "ninguno así{Enter}");
    await expect(field).toHaveValue("ninguno así");
    await userEvent.tab();
    await expect(field).toHaveValue("Almacén Santa Cruz — Parque Industrial");
  },
};

/**
 * **Con el teclado, un `Tab` por campo.** Elegido el almacén, `Tab` va a la nota: los botones que
 * lleva al lado —abrirlo, «Abrir en…», quitarlo— no son paradas del camino. `Alt+Enter` abre el
 * elegido sin soltar el teclado, y borrar su nombre lo quita.
 */
export const UnTabPorCampo: Story = {
  args: { items: ALMACENES },
  render: function Render() {
    const [almacen, setAlmacen] = useState<string | null>(ALMACENES[0]!.id);
    const [nota, setNota] = useState("");
    const [abierto, setAbierto] = useState("nada");
    return (
      <div className="flex max-w-md flex-col gap-3 rounded-box border border-line bg-surface p-4">
        <Field label="Almacén de origen">
          <Picker
            items={ALMACENES}
            value={almacen}
            onChange={setAlmacen}
            clearable
            onOpen={(id, donde) => setAbierto(`${id} en ${donde}`)}
          />
        </Field>
        <Field label="Nota">
          <TextInput value={nota} onChange={setNota} />
        </Field>
        <p className="text-meta text-muted">Abierto: {abierto}</p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const almacen = canvas.getByRole("combobox", { name: "Almacén de origen" });
    await userEvent.tab();
    await expect(almacen).toHaveFocus();
    await waitFor(() => expect(page.getByRole("listbox")).toBeVisible());
    await userEvent.tab();
    await expect(canvas.getByLabelText("Nota")).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(almacen).toHaveFocus();
    await userEvent.keyboard("{Alt>}{Enter}{/Alt}");
    await expect(canvas.getByText(`Abierto: ${ALMACENES[0]!.id} en modal`)).toBeVisible();
    await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
    await expect(almacen).toHaveValue(ALMACENES[0]!.name);
  },
};

/**
 * **El cursor lo puso la pantalla, no la persona.** Una ficha que se abre, o «ir al campo que falta»,
 * deja el cursor en el campo y su lista cerrada: abierta tapaba lo de abajo antes de que nadie lo
 * mirara. Se abre al escribir, con un clic, y al llegar con `Tab`, como siempre.
 */
export const ElCursorLoPoneLaPantalla: Story = {
  args: { items: ALMACENES },
  render: function Render() {
    const [almacen, setAlmacen] = useState("");
    const [avisar, setAvisar] = useState<string[]>([]);
    const [ciudad, setCiudad] = useState("");
    const formulario = useRef<HTMLDivElement>(null);
    return (
      <div
        ref={formulario}
        className="flex max-w-md flex-col gap-3 rounded-box border border-line bg-surface p-4"
      >
        <div className="flex gap-2">
          {["almacén", "avisar", "ciudad"].map((campo) => (
            <Button
              key={campo}
              size="sm"
              onClick={() => goToField(formulario.current, campo)}
            >
              Ir a {campo}
            </Button>
          ))}
        </div>
        <Field name="almacén" label="Almacén de origen">
          <Picker items={ALMACENES} value={almacen} onChange={setAlmacen} />
        </Field>
        <Field name="avisar" label="Avisar a">
          <TagsField
            value={avisar}
            onChange={setAvisar}
            options={[
              { value: "rosa", label: "Rosa Quispe" },
              { value: "ivan", label: "Iván Rojas" },
            ]}
          />
        </Field>
        <Field name="ciudad" label="Ciudad">
          <Suggest
            value={ciudad}
            onChange={setCiudad}
            suggestions={["La Paz", "Santa Cruz", "Sucre"]}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    for (const [campo, nombre] of [
      ["almacén", "Almacén de origen"],
      ["avisar", "Avisar a"],
      ["ciudad", "Ciudad"],
    ] as const) {
      await userEvent.click(canvas.getByRole("button", { name: `Ir a ${campo}` }));
      const control = canvas.getByRole("combobox", { name: nombre });
      await waitFor(() => expect(control).toHaveFocus());
      await expect(page.queryByRole("listbox")).toBeNull();
      // A click on it opens it, though it has the cursor already; and so does a letter.
      for (const abrir of [() => userEvent.click(control), () => userEvent.keyboard("s")]) {
        await abrir();
        await waitFor(() => expect(page.getByRole("listbox")).toBeVisible());
        await userEvent.keyboard("{Escape}{Escape}");
        await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
      }
    }
    // Arriving by themselves, it opens.
    await userEvent.tab({ shift: true });
    await expect(canvas.getByRole("combobox", { name: "Avisar a" })).toHaveFocus();
    await waitFor(() => expect(page.getByRole("listbox")).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
  },
};

/** Una ventana del espacio de trabajo: toma el foco al abrirse, y al cerrarse lo devuelve. */
function Ventana({ onClose }: { onClose: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement;
    caja.current?.focus();
    return () => {
      if (antes instanceof HTMLElement) antes.focus();
    };
  }, []);
  return (
    <div ref={caja} role="dialog" aria-label="Nuevo almacén" tabIndex={-1} className="mt-3">
      <Button size="sm" onClick={onClose}>
        Cerrar
      </Button>
    </div>
  );
}

/**
 * **Al volver de la ventana que abrió el campo.** «Crear y editar…» y «Buscar más…» llevan a otra
 * parte. Cerrada la ventana, el cursor vuelve al campo y la lista sigue cerrada: nadie la pidió.
 */
export const AlVolverDeLaVentana: Story = {
  args: { items: ALMACENES },
  render: function Render() {
    const [almacen, setAlmacen] = useState("");
    const [abierta, setAbierta] = useState(false);
    return (
      <div className="max-w-md rounded-box border border-line bg-surface p-4">
        <Field label="Almacén de origen">
          <Picker
            items={ALMACENES}
            value={almacen}
            onChange={setAlmacen}
            onCreateAndEdit={() => setAbierta(true)}
          />
        </Field>
        {abierta ? <Ventana onClose={() => setAbierta(false)} /> : null}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const field = canvas.getByRole("combobox", { name: "Almacén de origen" });
    await userEvent.type(field, "santa");
    const encontrado = await page.findByRole("option", { name: /Santa Cruz/ });
    await waitFor(() => expect(encontrado).toHaveAttribute("data-focused", "true"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await userEvent.click(await canvas.findByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(field).toHaveFocus());
    await new Promise((listo) => setTimeout(listo, 200));
    await expect(page.queryByRole("listbox")).toBeNull();
  },
};

/** Mientras las opciones llegan, lo dice — un picker vacío mientras carga se lee como «no
 *  hay nada», que es otra respuesta. Y en modo lectura es el nombre, sin caja. */
export const CargandoYLectura: Story = {
  args: { items: [] },
  render: () => (
    <div className="grid max-w-3xl gap-5 rounded-box border border-line bg-surface p-4 sm:grid-cols-2">
      <Field label="Cliente">
        <Picker items={[]} loading />
      </Field>
      <Field label="Almacén de origen">
        <Picker items={ALMACENES} value="W-SCZ" mode="read" />
      </Field>
    </div>
  ),
};

/* Two thousand customers that live «on the server»: the story hands them out forty at a
   time, with a delay, the way a `search_read` with `limit` and `offset` would. */
const RAZONES = [
  "Ferretería",
  "Constructora",
  "Importadora",
  "Distribuidora",
  "Agroindustrias",
];
const LUGARES = [
  "Illimani",
  "Andina",
  "del Oriente",
  "Mamoré",
  "Sajama",
  "Titicaca",
  "Chiquitana",
];
const CIUDADES = ["La Paz", "El Alto", "Santa Cruz", "Cochabamba", "Sucre", "Tarija"];
const TOTAL = 2000;
const PAGINA = 40;
const cliente = (n: number): PickerItem => ({
  id: `C-${n}`,
  name: `${RAZONES[n % RAZONES.length]} ${LUGARES[n % LUGARES.length]} ${Math.floor(n / 35) + 1}`,
  icon: Building2,
  meta: `NIT ${(1020304000 + n * 7).toString()} · ${CIUDADES[n % CIUDADES.length]}`,
  haystack: `${1020304000 + n * 7}`,
});

/** Desde el servidor: dos mil clientes que no están en memoria. Con `onLoadMore` la lista no
 *  se corta en 8 ni ofrece «ver todos…»: crece mientras bajás, de a cuarenta, dentro de una
 *  altura fija, y una fila callada al final dice que viene la página siguiente. Escribí y
 *  filtra lo que ya llegó — si el filtro deja el final a la vista, pide más solo. */
export const DesdeElServidor: Story = {
  args: { items: [] },
  render: function Render() {
    const [clientes, setClientes] = useState<PickerItem[]>([]);
    const [cargando, setCargando] = useState(true);
    const [cargandoMas, setCargandoMas] = useState(false);
    const [elegido, setCliente] = useState("");
    const pidiendo = useRef(false);

    const pedir = (desde: number, alLlegar: () => void) => {
      if (pidiendo.current || desde >= TOTAL) return;
      pidiendo.current = true;
      window.setTimeout(() => {
        const hasta = Math.min(desde + PAGINA, TOTAL);
        setClientes((ya) => [
          ...ya,
          ...Array.from({ length: hasta - desde }, (_, i) => cliente(desde + i)),
        ]);
        pidiendo.current = false;
        alLlegar();
      }, 700);
    };

    useEffect(() => {
      pedir(0, () => setCargando(false));
    }, []);

    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field
          label="Cliente"
          hint={`${clientes.length.toLocaleString("es-BO")} de ${TOTAL.toLocaleString("es-BO")} cargados`}
        >
          <Picker
            items={clientes}
            value={elegido}
            onChange={setCliente}
            loading={cargando}
            loadingMore={cargandoMas}
            onLoadMore={() => {
              if (clientes.length >= TOTAL) return;
              setCargandoMas(true);
              pedir(clientes.length, () => setCargandoMas(false));
            }}
          />
        </Field>
      </div>
    );
  },
};

/** Lo busca el servidor: con `onSearch` el picker no filtra lo que tiene — avisa lo que se
 *  escribe y dibuja lo que le contestan. Abre con los primeros diez de dos mil; escribir el
 *  código «C-1500» lo trae aunque nunca estuvo entre los diez, y aunque el código no se dibuja:
 *  la búsqueda literal del servidor mira campos que la opción no muestra. `valueLabel` dice el
 *  nombre del elegido cuando la lista vuelve a los primeros diez y él no está entre ellos. */
export const LoBuscaElServidor: Story = {
  args: { items: [] },
  render: function Render() {
    const [opciones, setOpciones] = useState<PickerItem[]>([]);
    const [pedidos, setPedidos] = useState<string[]>([]);
    const [elegido, setElegido] = useState("");
    const vistos = useRef(new Map<string, string>());
    // Asked once the person stops typing, as a search box asks a server: the hint counts what
    // really went, and no answer lands while the next key is still being typed.
    const pendiente = useRef<number | undefined>(undefined);
    const buscar = (texto: string) => {
      window.clearTimeout(pendiente.current);
      pendiente.current = window.setTimeout(() => {
        setPedidos((ya) => [...ya, texto]);
        const q = texto.trim().toLowerCase();
        const todos = Array.from({ length: TOTAL }, (_, i) => cliente(i));
        const hallados = todos
          .filter(
            (c) => q === "" || `${c.id} ${c.name} ${c.haystack}`.toLowerCase().includes(q),
          )
          .slice(0, 10);
        for (const c of hallados) vistos.current.set(c.id, c.name);
        setOpciones(hallados);
      }, 150);
    };
    useEffect(() => buscar(""), []);
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Cliente" hint={`pedidos al servidor: ${pedidos.length}`}>
          <Picker
            items={opciones}
            value={elegido}
            onChange={setElegido}
            onSearch={buscar}
            valueLabel={elegido === "" ? undefined : (vistos.current.get(elegido) ?? "")}
          />
        </Field>
        <p className="mt-2 text-meta text-muted">elegido: {elegido || "—"}</p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const campo = await canvas.findByRole("combobox", { name: "Cliente" });
    await userEvent.click(campo);
    // The first ten, all of them: the consumer chose the page, the picker caps nothing.
    await waitFor(() => expect(page.getAllByRole("option")).toHaveLength(10));
    const lejos = cliente(1500);
    await userEvent.type(campo, lejos.id);
    // Found by the SERVER, by a code no option shows: filtering itself would drop it.
    await userEvent.click(await page.findByRole("option", { name: new RegExp(lejos.name) }));
    await expect(await canvas.findByText("elegido: C-1500")).toBeVisible();
    // The list went back to the first ten; the field still says who was chosen.
    await expect(campo).toHaveValue(lejos.name);
    // Escape closes the list, though the chosen one is none of the ten it shows.
    await userEvent.type(campo, "Sajama");
    const lista = await page.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(lista).not.toBeInTheDocument());
    await expect(campo).toHaveValue(lejos.name);
    // And passing through the field leaves it as it was.
    await userEvent.tab();
    await expect(campo).not.toHaveFocus();
    await expect(campo).toHaveValue(lejos.name);
  },
};

/** Secciones: los clientes con los que trabajaste esta semana arriba, bajo «Recientes», y el
 *  resto bajo «Todos». El orden es el que viene en `items` — el picker agrupa las seguidas
 *  con la misma `section`, no reordena. */
export const Secciones: Story = {
  args: { items: [] },
  render: function Render() {
    const recientes = [3, 17, 42].map((n) => ({ ...cliente(n), section: "Recientes" }));
    const todos = Array.from({ length: 30 }, (_, n) => ({
      ...cliente(n + 100),
      section: "Todos",
    }));
    const [valor, setValor] = useState("C-17");
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Cliente">
          <Picker
            items={[...recientes, ...todos]}
            value={valor}
            onChange={setValor}
            onBrowseAll={() => {}}
          />
        </Field>
      </div>
    );
  },
};

/** The free slots of a clinic's agenda: the hour is what is compared, so it leads. */
const TURNOS: (PickerItem & { hora: string; medico: string; consultorio: string })[] = [
  { hora: "08:30", medico: "Dra. Ana Pérez", consultorio: "consultorio 2" },
  { hora: "09:00", medico: "Dra. Ana Pérez", consultorio: "consultorio 2" },
  { hora: "09:00", medico: "Dr. Luis Mamani", consultorio: "consultorio 4" },
  { hora: "10:30", medico: "Dr. Luis Mamani", consultorio: "consultorio 4" },
  { hora: "11:00", medico: "Dra. Carla Rojas", consultorio: "consultorio 1" },
].map((t) => ({ ...t, id: `${t.hora}-${t.medico}`, name: `${t.hora} · ${t.medico}` }));

/** **Una opción que no encaja en «nombre + dato + aparte».** Un turno se elige por la hora:
 *  va grande, en su columna, y el médico y el consultorio a su lado. `renderOption` pone el
 *  contenido; la fila sigue siendo del `Picker` —teclas, la búsqueda por `name`, la ✓ del
 *  elegido—. Lo que no está en `PickerItem` se busca por `id` en los datos propios. */
export const OpcionPropia: Story = {
  args: { items: TURNOS },
  render: function Render() {
    const [turno, setTurno] = useState<string>();
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Turno">
          <Picker
            items={TURNOS}
            value={turno}
            onChange={setTurno}
            renderOption={(item, { query }) => {
              const t = TURNOS.find((one) => one.id === item.id);
              return (
                <span className="flex min-w-0 items-center gap-3">
                  <span className="text-lead font-semibold tabular-nums text-ink">
                    {t?.hora}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-meta text-ink">
                      <MatchedText text={t?.medico ?? item.name} query={query} />
                    </span>
                    <span className="text-micro text-muted">{t?.consultorio}</span>
                  </span>
                </span>
              );
            }}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    const field = canvas.getByRole("combobox");
    await userEvent.click(field);
    /* Searched by `name`, the content is the application's. */
    await userEvent.type(field, "mamani");
    const options = await page.findAllByRole("option");
    await expect(options).toHaveLength(2);
    await expect(options[0]).toHaveTextContent("consultorio 4");
    await userEvent.click(options[1]!);
    await waitFor(() => expect(field).toHaveValue("10:30 · Dr. Luis Mamani"));
  },
};

/**
 * **Se puede dejar vacío.** Con `clearable`, un campo que puede quedar sin elegir tiene la × al
 * lado del nombre, y borrar el nombre y salir también lo vacía — «ninguno» sin una opción falsa
 * en la lista —: `onChange` recibe `null`, por la misma puerta que cualquier elección, así que
 * quien guarda lo que recibe ya guarda «ninguno». Sin `clearable` (un campo obligatorio) la
 * elección se cambia, nunca se quita.
 */
export const SePuedeDejarVacio: Story = {
  args: { items: ALMACENES },
  render: function Render() {
    const [almacen, setAlmacen] = useState<string | null>(ALMACENES[0]!.id);
    return (
      <div className="flex max-w-md flex-col gap-2 rounded-box border border-line bg-surface p-4">
        <Field label="Almacén de origen">
          <Picker items={ALMACENES} value={almacen} onChange={setAlmacen} clearable />
        </Field>
        <p className="text-meta">
          {almacen === null ? "Ninguno elegido" : `Elegido: ${almacen}`}
        </p>
        <Button size="sm" onClick={() => setAlmacen("A-99")}>
          Poner uno que ya no está
        </Button>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Quitar" }));
    await expect(await canvas.findByText("Ninguno elegido")).toBeVisible();
    // Chosen again, then the name erased and the field left: empty again.
    const field = canvas.getByRole("combobox", { name: "Almacén de origen" });
    await userEvent.click(field);
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("option", {
        name: new RegExp(ALMACENES[1]!.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      }),
    );
    await expect(await canvas.findByText(`Elegido: ${ALMACENES[1]!.id}`)).toBeVisible();
    await userEvent.clear(field);
    await userEvent.tab();
    await waitFor(() => expect(canvas.getByText("Ninguno elegido")).toBeVisible());
    // One nobody knows any more shows no name to erase: the key itself takes it away.
    await userEvent.click(canvas.getByRole("button", { name: "Poner uno que ya no está" }));
    await expect(canvas.getByText("Elegido: A-99")).toBeVisible();
    await userEvent.click(field);
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByText("Elegido: A-99")).toBeVisible();
    await userEvent.keyboard("{Backspace}");
    await expect(canvas.getByText("Ninguno elegido")).toBeVisible();
  },
};
