import {
  Button,
  CellInline,
  CellStack,
  type DataColumn,
  DataTable,
  DateValue,
  GroupingLevels,
  IconButton,
  levelKey,
  NumberInput,
  type Pile,
  ProgressBar,
  SearchBar,
  type SearchCriteria,
  type SortState,
  StatusDot,
  Tag,
  TextInput,
  useGroupingControl,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Ban, Check, Copy, FileDown, Pencil, X } from "lucide-react";
import { Profiler, useState } from "react";
import { expect, mocked, spyOn, userEvent, waitFor, within } from "storybook/test";

import {
  type Invoice,
  INVOICES,
  money,
  STATE_LABEL,
  STATE_TONE,
  subtotalOf,
} from "../../support/erp";
import { PRODUCTS } from "../../support/erp-catalog";

type Item = Invoice;

/** The invoices of the sales module. Twelve are enough to group and to scroll. */
const ITEMS = INVOICES.slice(0, 12);

/* What each invoice has already collected, as a share of its total. Invented but
   stable: paid ones are paid, drafts collected nothing, the rest are in between. */
function cobrado(d: Item): number {
  if (d.state === "paid") return 100;
  if (d.state === "draft" || d.state === "cancelled") return 0;
  return (Number(d.id.slice(3)) * 37) % 90;
}

const COLUMNS: DataColumn<Item>[] = [
  {
    id: "number",
    header: "número",
    value: (d) => d.number,
    cell: (d) => <span className="text-primary">{d.number}</span>,
    width: 150,
  },
  { id: "customer", header: "cliente", value: (d) => d.customer },
  {
    id: "state",
    header: "estado",
    value: (d) => STATE_LABEL[d.state],
    cell: (d) => <Tag tone={STATE_TONE[d.state]}>{STATE_LABEL[d.state]}</Tag>,
    width: 130,
  },
  {
    id: "monto",
    header: "monto",
    value: (d) => (subtotalOf(d) >= 20000 ? "grande" : "chico"),
    width: 110,
  },
  {
    id: "lines",
    header: "líneas",
    value: (d) => d.lines.length,
    numeric: true,
    aggregate: "max",
    width: 110,
  },
  {
    id: "total",
    header: "total",
    value: (d) => subtotalOf(d),
    cell: (d) => money(subtotalOf(d)),
    numeric: true,
    aggregate: "sum",
    width: 160,
  },
];

const FACETAS = [
  { id: "number", label: "número" },
  { id: "customer", label: "cliente" },
];

const AGRUPABLES = [
  { field: "state", label: "estado" },
  { field: "monto", label: "monto" },
];

/* El `meta` no se tipa con `satisfies Meta<typeof DataTable>`: `DataTable` es
   genérico y Storybook fija su `T` en `object`, así que `DataColumn<Item>` deja
   de ser asignable. Las historias usan `render` y no `args`, así que no se
   pierde nada — y el componente sí está tipado donde importa, que es adentro. */
const meta: Meta = {
  title: "3 · Componentes/Datos/Tabla",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Un conjunto de registros: ordenado, agrupado, elegido, abierto y escrito en su lugar. `Table`/`Th`/`Td` se usan solas —las líneas de una factura no necesitan agrupar—. Las columnas, las acciones y lo que hace cada toque se escriben ahí mismo, sin memorizar nada: la tabla le pregunta a cada columna qué dice y vuelve a dibujar sólo la fila que dice otra cosa.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Agrupar: Story = {
  render: () => {
    const [sort, setSort] = useState<SortState[]>([{ key: "total", direction: "desc" }]);
    /* Los niveles, EN ORDEN: el primero parte, el segundo parte lo que quedó.
       Sacar «estado» dejando «monto» deja un nivel, no cero — por eso es una
       lista y no un eje que se prende y se apaga. */
    const grouping = useGroupingControl({ levels: [{ field: "state" }] });
    /* Un nivel trae su CLAVE y su rótulo. La clave es la del motor —la misma que
       arman las otras presentaciones, así que los montones son los mismos— y el
       rótulo es lo que se lee. Acá la tabla está sola, así que los pone la
       historia; en una lista los pone `List`. */
    const niveles = grouping.levels.map((level) => ({
      id: levelKey(level),
      label: AGRUPABLES.find((one) => one.field === level.field)?.label ?? level.field,
      /* La clave sale de la columna que contesta por ese campo: «monto» no es un
         dato de la fila, es «grande» o «chico» según el total. */
      keyOf: (item: Item) =>
        String(COLUMNS.find((one) => one.id === level.field)?.value(item) ?? ""),
      labelOf: (key: string) => key,
    }));
    const [elegidas, setElegidas] = useState<Set<string>>(new Set());
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);

    return (
      <div className="flex flex-col gap-4 bg-ground px-8 py-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-title font-semibold text-ink">Agrupar y ordenar</h1>
          <p className="max-w-prose text-body text-muted">
            Ordenar una columna reordena los <em>grupos</em>, no las facturas sueltas — y cada
            grupo muestra su agregado: el{" "}
            <strong className="font-medium text-ink">total</strong> suma, las{" "}
            <strong className="font-medium text-ink">líneas</strong> toman el máximo. Eso es
            lo que no vale la pena escribir a mano.
          </p>
          {/* La tabla SOLA. El catálogo armado —barra, buscador, paginación—
              vive en `4 · Vistas/Lista`, y en un solo lugar: tenerlo dos veces
              garantiza que uno se quede atrás. */}
          <div className="flex flex-wrap items-center gap-2">
            <SearchBar
              facets={FACETAS}
              criteria={criteria}
              onCriteriaChange={setCriteria}
              placeholder="buscar una factura…"
              grouping={<GroupingLevels fields={AGRUPABLES} control={grouping} />}
            />
          </div>
        </header>

        <div className="overflow-hidden rounded-box border border-line bg-surface">
          <DataTable
            data={ITEMS}
            columns={COLUMNS}
            getRowId={(d) => d.id}
            sort={sort}
            onSortChange={setSort}
            levels={niveles}
            totals
            selected={elegidas}
            onSelectedChange={setElegidas}
            height={420}
          />
        </div>
        <p className="text-meta text-muted">Elegidas: {elegidas.size}</p>
      </div>
    );
  },
  /* Un grupo se elige ENTERO desde su banda: la casilla al lado del nombre marca sus filas;
     otra vez, las suelta. */
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const grupos = await canvas.findAllByRole("checkbox", { name: /^Elegir el grupo «/ });
    const primero = grupos[0]!;
    await userEvent.click(primero);
    await expect(primero).toBeChecked();
    const elegidas = Number(canvas.getByText(/^Elegidas: /).textContent?.replace(/\D/g, ""));
    await expect(elegidas).toBeGreaterThan(0);
    await expect(
      canvas.getAllByRole("checkbox", { name: "Elegir la fila", checked: true }),
    ).toHaveLength(elegidas);
    await userEvent.click(primero);
    await expect(primero).not.toBeChecked();
    await expect(canvas.getByText("Elegidas: 0")).toBeInTheDocument();
  },
};

/**
 * **Widgets en la celda y acciones en la fila.**
 *
 * La celda no es texto: es el lugar donde un dato elige cómo mostrarse. `cell`
 * devuelve cualquier pieza del sistema —`Tag`, `StatusDot`, `ProgressBar`— y la
 * tabla no se entera, porque no sabe qué es una factura.
 *
 * Las acciones de fila se declaran una vez con `rowActions` y **se dibujan
 * escondidas**: aparecen sólo en la fila donde está el puntero. Es la diferencia
 * entre una tabla con datos y una tabla con ciento veinte botones prendidos
 * compitiendo con los datos. Pasá el puntero por una fila.
 */
export const Widgets: Story = {
  render: () => {
    const [sort, setSort] = useState<SortState[]>([]);
    const [ultima, setUltima] = useState<string | null>(null);

    const CON_WIDGETS: DataColumn<Item>[] = [
      {
        id: "number",
        header: "número",
        value: (d) => d.number,
        cell: (d) => <span className="text-primary">{d.number}</span>,
        width: 150,
      },
      { id: "customer", header: "cliente", value: (d) => d.customer },
      {
        id: "state",
        header: "estado",
        value: (d) => STATE_LABEL[d.state],
        cell: (d) => <StatusDot tone={STATE_TONE[d.state]} label={STATE_LABEL[d.state]} />,
        width: 150,
      },
      {
        id: "cobrado",
        header: "cobrado",
        value: (d) => cobrado(d),
        cell: (d) => (
          <ProgressBar
            value={cobrado(d)}
            label={`${cobrado(d)} % cobrado de ${d.number}`}
            width="w-20"
          />
        ),
        width: 160,
      },
      {
        id: "salesperson",
        header: "vendedor",
        value: (d) => d.salesperson,
        cell: (d) => <Tag tone="neutral">{d.salesperson}</Tag>,
        width: 180,
      },
      {
        id: "total",
        header: "total",
        value: (d) => subtotalOf(d),
        cell: (d) => money(subtotalOf(d)),
        numeric: true,
        width: 150,
      },
    ];

    return (
      <div className="flex flex-col gap-4 bg-ground px-8 py-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-title font-semibold text-ink">Widgets y acciones</h1>
          <p className="max-w-prose text-body text-muted">
            Pasá el puntero por una fila: las acciones aparecen a la derecha y se van cuando
            salís. Con el tabulador también se llega a ellas.
          </p>
          <p className="h-5 font-mono text-micro text-muted">
            {ultima === null ? "—" : ultima}
          </p>
        </header>

        <div className="overflow-hidden rounded-box bg-surface">
          <DataTable
            data={ITEMS.slice(0, 6)}
            columns={CON_WIDGETS}
            getRowId={(d) => d.id}
            sort={sort}
            onSortChange={setSort}
            totals
            rowActions={(d) => [
              {
                id: "editar",
                label: "Editar",
                icon: Pencil,
                onSelect: () => setUltima(`editar → ${d.number}`),
              },
              {
                id: "duplicar",
                label: "Duplicar",
                icon: Copy,
                onSelect: () => setUltima(`duplicar → ${d.number}`),
              },
              {
                id: "descargar",
                label: "Descargar el PDF",
                icon: FileDown,
                onSelect: () => setUltima(`descargar el PDF → ${d.number}`),
              },
              {
                id: "anular",
                label: "Anular",
                icon: Ban,
                tone: "danger",
                onSelect: () => setUltima(`anular → ${d.number}`),
              },
            ]}
          />
        </div>
      </div>
    );
  },
};

/* ================================================================== *
 *  MILES DE FILAS.
 *
 *  Pasados `WINDOW_FROM` (200) la tabla dibuja sólo las filas que se ven, y la
 *  tabla sigue siendo una `<table>`: lo que no se dibuja es una fila vacía
 *  arriba y otra abajo con su alto real, y `aria-rowcount` dice cuántas son de
 *  verdad. El que scrollea lo encuentra ella —la página, un panel, su propia
 *  caja—; no hay que decírselo.
 * ================================================================== */

/** Cinco mil facturas: las treinta y dos de siempre, repetidas con su número. */
const MILES: readonly Item[] = Array.from({ length: 5000 }, (_, i) => ({
  ...INVOICES[i % INVOICES.length]!,
  id: `INV${i}`,
  number: `FAC/2026/${String(i + 1).padStart(5, "0")}`,
}));

/** Las filas que hay de verdad en el DOM, sin las de relleno. */
const dibujadas = (root: HTMLElement) => root.querySelectorAll("tbody tr[data-index]").length;

/** **Con la página.** Sin `height` la tabla no tiene scroll propio: el que se mueve
 *  es la página —como dentro de `AppFrame`, donde eso mantiene pegadas la barra de
 *  la aplicación, la de la lista y el encabezado—, y la ventana de filas lo sigue.
 *  De cinco mil se dibujan unas cincuenta. */
export const MilesDeFilas: Story = {
  render: () => (
    <div className="bg-ground px-8 py-8">
      <div className="overflow-clip rounded-box border border-line bg-surface">
        <DataTable data={MILES} columns={COLUMNS} getRowId={(d) => d.id} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The table says how many rows it really has — the header plus five thousand. */
    await expect(canvas.getByRole("table")).toHaveAttribute("aria-rowcount", "5001");
    await expect(dibujadas(canvasElement)).toBeLessThan(120);
    await expect(canvas.getByText("FAC/2026/00001")).toBeVisible();

    /* What has the focus stays drawn while the page scrolls away from it. */
    const first = canvasElement.querySelector<HTMLButtonElement>(
      'tbody tr[data-index="0"] button',
    );
    first?.focus();
    window.scrollTo(0, document.documentElement.scrollHeight);
    await expect(await canvas.findByText("FAC/2026/05000")).toBeVisible();
    await expect(dibujadas(canvasElement)).toBeLessThan(120);
    await expect(first?.isConnected).toBe(true);
    await expect(first).toHaveFocus();
    window.scrollTo(0, 0);
  },
};

/** **Crece sin moverse.** Pasadas las doscientas la tabla deja de dibujar las que no se ven, y el
 *  cambio no se nota: quien pidió cincuenta más se queda en la fila que miraba, con el foco en el
 *  botón que tocó, que baja con las que llegan. */
export const CreceSinMoverse: Story = {
  render: function Render() {
    const [held, setHeld] = useState(150);
    const pile: Pile<Item> = {
      path: ["2026"],
      depth: 0,
      field: "year",
      key: "2026",
      label: "2026",
      count: MILES.length,
      items: MILES.slice(0, held),
      piles: [],
      more: 50,
    };
    return (
      <div className="bg-ground px-8 py-8">
        <div className="overflow-clip rounded-box border border-line bg-surface">
          <DataTable
            data={pile.items}
            columns={COLUMNS}
            getRowId={(d) => d.id}
            levels={[
              { id: "year", label: "año", keyOf: () => "2026", labelOf: (key) => key },
            ]}
            piles={[pile]}
            onMore={() => setHeld((now) => now + 50)}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const more = () => canvas.getByRole("button", { name: /^Ver 50 más de/ });
    for (const [last, rows] of [
      ["FAC/2026/00150", "203"],
      ["FAC/2026/00200", "253"],
    ] as const) {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const before = (await canvas.findByText(last)).getBoundingClientRect().top;
      await userEvent.click(more());
      await waitFor(() =>
        expect(canvas.getByRole("table")).toHaveAttribute("aria-rowcount", rows),
      );
      const after = canvas.getByText(last).getBoundingClientRect().top;
      await expect(Math.abs(after - before)).toBeLessThan(100);
      await expect(more()).toHaveFocus();
    }
    await expect(dibujadas(canvasElement)).toBeLessThan(120);
    window.scrollTo(0, 0);
  },
};

/** **En su caja, y agrupada.** Con `height` la tabla scrollea adentro, y las filas
 *  de grupo entran en la misma ventana: plegar un montón saca sus filas de la
 *  secuencia, y la ventana se acomoda. */
export const MilesDeFilasEnCaja: Story = {
  render: () => {
    const niveles = [
      {
        id: "state",
        label: "estado",
        keyOf: (item: Item) => STATE_LABEL[item.state],
        labelOf: (key: string) => key,
      },
    ];
    const [plegados, setPlegados] = useState<string[]>([]);
    return (
      <div className="bg-ground px-8 py-8">
        <div className="overflow-clip rounded-box border border-line bg-surface">
          <DataTable
            data={MILES}
            columns={COLUMNS}
            getRowId={(d) => d.id}
            levels={niveles}
            collapsed={plegados}
            onGroupToggle={(key) =>
              setPlegados((now) =>
                now.includes(key) ? now.filter((one) => one !== key) : [...now, key],
              )
            }
            totals
            height={420}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(dibujadas(canvasElement)).toBeLessThan(60);
    const box = canvasElement.querySelector("table")!.parentElement!;
    box.scrollTop = box.scrollHeight;
    await waitFor(() =>
      expect(canvasElement.querySelector("tbody tr[data-index]:last-of-type")).not.toBeNull(),
    );
    /* The last row of the sequence is drawn at the bottom of the box. */
    const rows = Number(canvas.getByRole("table").getAttribute("aria-rowcount"));
    await waitFor(() =>
      expect(canvasElement.querySelector(`tr[aria-rowindex="${rows - 1}"]`)).not.toBeNull(),
    );
    await expect(dibujadas(canvasElement)).toBeLessThan(60);
  },
};

export const Inventario: Story = {
  tags: ["screen"],
  render: function Render() {
    const [rows, setRows] = useState(() =>
      PRODUCTS.filter((p) => p.category === "Equipos" || p.category === "Insumos"),
    );
    const [editing, setEditing] = useState<{ id: string; stock: number | null }>();
    const [opened, setOpened] = useState("");
    return (
      <div className="flex flex-col gap-2 bg-surface p-4">
        <DataTable
          data={rows}
          getRowId={(p) => p.id}
          onRowClick={(p) => setOpened(p.name)}
          columns={[
            { id: "sku", header: "Código", value: (p) => p.sku },
            {
              id: "product",
              header: "Producto",
              value: (p) => p.name,
              cell: (p) => <CellStack primary={p.name} secondary={p.description} wrap />,
            },
            {
              id: "price",
              header: "Precio unitario",
              numeric: true,
              value: (p) => p.price,
              cell: (p) => money(p.price),
            },
            {
              id: "stock",
              header: "A la mano",
              numeric: true,
              value: (p) => p.stock,
              cell: (p) => (
                <CellInline
                  after={
                    editing?.id === p.id ? (
                      <span className="inline-flex items-center gap-1">
                        <NumberInput
                          aria-label={"Cantidad · " + p.sku}
                          value={editing.stock}
                          onChange={(stock) => setEditing({ id: p.id, stock })}
                        />
                        <IconButton
                          icon={Check}
                          label="Aplicar ajuste"
                          disabled={editing.stock === null}
                          onClick={() => {
                            const stock = editing.stock;
                            if (stock === null) return;
                            setRows((all) =>
                              all.map((r) => (r.id === p.id ? { ...r, stock } : r)),
                            );
                            setEditing(undefined);
                          }}
                        />
                        <IconButton
                          icon={X}
                          label="Cancelar ajuste"
                          onClick={() => setEditing(undefined)}
                        />
                      </span>
                    ) : (
                      <IconButton
                        icon={Pencil}
                        label={"Ajustar · " + p.sku}
                        onClick={() => setEditing({ id: p.id, stock: p.stock })}
                      />
                    )
                  }
                >
                  {editing?.id === p.id ? null : p.stock}
                </CellInline>
              ),
            },
            {
              id: "value",
              header: "Valor total",
              numeric: true,
              value: (p) => p.price * p.stock,
              cell: (p) => money(p.price * p.stock),
            },
          ]}
        />
        <output data-testid="opened" className="text-meta text-muted">
          {opened}
        </output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Ajustar · HW-IMP-T80" }));
    const field = c.getByRole("textbox", { name: "Cantidad · HW-IMP-T80" });
    await userEvent.clear(field);
    await userEvent.type(field, "7");
    await userEvent.click(c.getByRole("button", { name: "Aplicar ajuste" }));
    await expect(c.getByText("7")).toBeVisible();
    await expect(c.getByTestId("opened")).toBeEmptyDOMElement();
    await userEvent.click(c.getByText("Lector de código de barras inalámbrico"));
    await expect(c.getByTestId("opened")).toHaveTextContent(
      "Lector de código de barras inalámbrico",
    );
  },
};

/* Las filas que se volvieron a dibujar, por su número. React le avisa a un `Profiler` cada vez
   que dibuja lo que tiene adentro, y sólo entonces. */
const dibujadasDeNuevo = new Set<string>();
const anotar = (number: string) => {
  dibujadasDeNuevo.add(number);
};

/** Todo escrito en el momento, como lo escribe cualquier pantalla: las columnas, las acciones y
 *  lo que hace cada toque son otras funciones en cada dibujo. */
export const SeDibujaLoQueCambia: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "La pantalla se dibuja de nuevo y ninguna fila lo hace; elegir una dibuja esa sola. Y lo que se aprieta corre siempre la última función que escribió la pantalla, aunque su fila no se haya vuelto a dibujar.",
      },
    },
  },
  render: function Render() {
    const [rows, setRows] = useState(ITEMS);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [turn, setTurn] = useState(1);
    const [done, setDone] = useState("");
    return (
      <div className="flex flex-col gap-3 bg-surface p-4">
        <div className="flex items-center gap-2">
          <Button onClick={() => setTurn((now) => now + 1)}>Dibujar de nuevo</Button>
          <Button
            onClick={() =>
              setRows((all) =>
                all.map((row, at) => (at === 1 ? { ...row, customer: "Otro cliente" } : row)),
              )
            }
          >
            Cambiar la segunda
          </Button>
          <output data-testid="done" className="text-meta text-muted">
            {done}
          </output>
        </div>
        <DataTable
          data={rows}
          getRowId={(row) => row.id}
          selected={selected}
          onSelectedChange={setSelected}
          onRowClick={(row) => setDone(`abrir ${row.number} · turno ${turn}`)}
          rowActions={(row) => [
            {
              id: "cancel",
              label: "Anular",
              icon: Ban,
              onSelect: () => setDone(`anular ${row.number} · turno ${turn}`),
            },
          ]}
          columns={[
            {
              id: "number",
              header: "número",
              value: (row) => row.number,
              cell: (row) => (
                <Profiler id={row.number} onRender={anotar}>
                  {row.number}
                </Profiler>
              ),
            },
            {
              id: "customer",
              header: "cliente",
              value: (row) => row.customer,
              edit: {
                render: () => (
                  <Button onClick={() => setTurn((now) => now + 1)}>{`Turno ${turn}`}</Button>
                ),
              },
            },
            {
              id: "total",
              header: "total",
              numeric: true,
              value: (row) => subtotalOf(row),
              cell: (row) => money(subtotalOf(row)),
            },
          ]}
        />
      </div>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const [first, second] = [ITEMS[0]!, ITEMS[1]!];
    const rowOf = (item: Item) => canvas.getByText(item.number).closest("tr")!;
    const done = canvas.getByTestId("done");
    /* Qué filas dibuja de nuevo un gesto. */
    const redrawn = async (gesture: () => Promise<void>) => {
      dibujadasDeNuevo.clear();
      await gesture();
      return [...dibujadasDeNuevo];
    };

    await step("La pantalla se dibuja de nuevo: ninguna fila", async () => {
      const rows = await redrawn(() =>
        userEvent.click(canvas.getByRole("button", { name: "Dibujar de nuevo" })),
      );
      await expect(rows).toEqual([]);
    });
    await step("Y lo que se aprieta es lo último que se escribió", async () => {
      await userEvent.click(within(rowOf(first)).getByText(first.number));
      await expect(done).toHaveTextContent(`abrir ${first.number} · turno 2`);
      await userEvent.click(within(rowOf(second)).getByRole("button", { name: "Anular" }));
      await expect(done).toHaveTextContent(`anular ${second.number} · turno 2`);
    });
    await step("Elegir una dibuja esa sola; cambiar un registro, el suyo", async () => {
      const chosen = await redrawn(() =>
        userEvent.click(within(rowOf(first)).getByRole("checkbox")),
      );
      await expect(chosen).toEqual([first.number]);
      const changed = await redrawn(() =>
        userEvent.click(canvas.getByRole("button", { name: "Cambiar la segunda" })),
      );
      await expect(changed).toEqual([second.number]);
      await expect(within(rowOf(second)).getByText("Otro cliente")).toBeVisible();
    });
    await step("Un editor abierto dice lo que la pantalla sabe ahora", async () => {
      await userEvent.click(
        within(rowOf(first)).getByRole("button", { name: /Editar cliente/ }),
      );
      const editor = within(await within(document.body).findByRole("dialog"));
      await userEvent.click(editor.getByRole("button", { name: "Turno 2" }));
      await expect(await editor.findByRole("button", { name: "Turno 3" })).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
      await expect(
        within(rowOf(first)).getByRole("button", { name: /Editar cliente/ }),
      ).toHaveFocus();
    });
  },
};

/**
 * **Hace cuánto.** Una fila se dibuja de nuevo solo cuando su registro dice otra cosa, y el
 * tiempo que pasa no está en ningún registro: «hace 1 minuto» se pone al día sola, cada minuto,
 * aunque nadie toque la pantalla.
 */
export const HaceCuantoSeActualizaSola: Story = {
  beforeEach() {
    const timers = spyOn(window, "setInterval");
    return () => timers.mockRestore();
  },
  render: function Render() {
    const [received] = useState(() => Date.now() - 59_000);
    return (
      <DataTable
        data={[{ id: "FAC/2026/0142", received }]}
        columns={[
          { id: "id", header: "número", value: (row) => row.id },
          {
            id: "received",
            header: "recibida",
            value: (row) => row.received,
            cell: (row) => <DateValue when={row.received} />,
          },
        ]}
        getRowId={(row) => row.id}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const [said] = await waitFor(() => {
      const found = [...canvasElement.querySelectorAll("tbody time")];
      if (found.length === 0) throw new Error("not drawn yet");
      return found as HTMLTimeElement[];
    });
    const age = () => Date.now() - Date.parse(said!.dateTime);
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, 60_100 - age())));
    /* The tick of the minute, brought forward: nothing else draws the table again. */
    const minute = mocked(window.setInterval).mock.calls.find(
      ([, every]) => every === 60_000,
    );
    (minute?.[0] as (() => void) | undefined)?.();
    await waitFor(() => expect(said).toHaveTextContent("hace 1 minuto"));
  },
};

type Gasto = { id: string; concepto: string; importe: number | null };

/**
 * **Un gasto tras otro, sin tocar el mouse.** La fila nueva termina en el importe: `Tab` guarda el
 * gasto y empieza otro, `Enter` lo guarda y tocar afuera también. En los tres se guarda con el
 * número recién escrito.
 */
export const GastosUnoTrasOtro: Story = {
  render: function Render() {
    const [gastos, setGastos] = useState<Gasto[]>([]);
    const [draft, setDraft] = useState<Gasto | null>(null);
    return (
      <div className="bg-ground p-8">
        <div className="overflow-clip rounded-box border border-line bg-surface">
          <DataTable<Gasto>
            data={gastos}
            getRowId={(gasto) => gasto.id}
            create={{
              draft,
              label: "Agregar un gasto",
              onStart: () =>
                setDraft({ id: crypto.randomUUID(), concepto: "", importe: null }),
              onChange: setDraft,
              onCommit: (gasto) => {
                setGastos((all) => [...all, gasto]);
                setDraft(null);
              },
              onCancel: () => setDraft(null),
            }}
            columns={[
              {
                id: "concepto",
                header: "concepto",
                value: (gasto) => gasto.concepto,
                input: (gasto, set) => (
                  <TextInput
                    aria-label="Concepto"
                    value={gasto.concepto}
                    onChange={(concepto) => set({ ...gasto, concepto })}
                  />
                ),
              },
              {
                id: "importe",
                header: "importe",
                numeric: true,
                value: (gasto) => gasto.importe,
                input: (gasto, set) => (
                  <NumberInput
                    aria-label="Importe"
                    value={gasto.importe}
                    onChange={(importe) => set({ ...gasto, importe })}
                  />
                ),
              },
            ]}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const fila = (concepto: string) => canvas.getByText(concepto).closest("tr");
    await step("Tab guarda el gasto y empieza el que sigue", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Agregar un gasto" }));
      await userEvent.keyboard("Taxi{Tab}25{Tab}");
      await waitFor(() => expect(fila("Taxi")).toHaveTextContent("25"));
      await expect(canvas.getByRole("textbox", { name: "Concepto" })).toHaveFocus();
    });
    await step("Enter lo guarda", async () => {
      await userEvent.keyboard("Almuerzo{Tab}40{Enter}");
      await waitFor(() => expect(fila("Almuerzo")).toHaveTextContent("40"));
    });
    await step("tocar afuera también", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Agregar un gasto" }));
      await userEvent.keyboard("Papel{Tab}12");
      await userEvent.click(document.body);
      await waitFor(() => expect(fila("Papel")).toHaveTextContent("12"));
    });
  },
};
