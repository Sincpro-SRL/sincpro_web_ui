import type { Record } from "@sincpro/web-ui";
import {
  Button,
  compareBy,
  List,
  type ListPresent,
  NumberInput,
  Picker,
  type Pile,
  Select,
  type SortState,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { orderName, STAGE_LABEL as LABEL } from "../../support/erp-lists";
import type { Item, Tasa } from "./shared";
import {
  APLICA,
  COLUMNAS,
  CONTADOS,
  CUENTAS,
  filaDe,
  ITEMS,
  PAGINA,
  POR_VARIOS,
  TASAS,
  TOPE,
} from "./shared";

const meta: Meta<typeof List<Item>> = {
  /* Screens a person works on: one primary action, and a second pass in dark (vitest). */
  tags: ["screen"],
  title: "4 · Vistas/Lista/Ordenar, agrupar y editar",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Lo que se le hace al conjunto: ordenar por varios campos, agrupar en el servidor, editar en la grilla.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof List<Item>>;

/**
 * **Ordenar por varios campos.** Por fecha, en la misma fecha por cliente, y después por
 * vendedor: el segundo criterio sólo decide entre las filas que el primero deja iguales.
 *
 * Dos puertas al MISMO orden. En la tabla, clic en un encabezado ordena sólo por esa columna
 * y **Mayús+clic la agrega como desempate** — cada encabezado ordenado lleva su lugar (1, 2,
 * 3) junto a la flecha. En la barra, «Ordenar» abre la lista entera: se agrega un criterio, se
 * invierte, se quita o se arrastra para cambiar cuál manda (con el teclado, desde el asa:
 * Enter, flechas, Enter). Cambiar a filas conserva el orden: es del conjunto.
 */
export const OrdenarPorVarios: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = (name: string) =>
      canvas.getByRole("columnheader", { name: new RegExp(name) });

    /* Clic: sólo esa columna. */
    await userEvent.click(within(header("fecha")).getByRole("button"));
    await expect(header("fecha")).toHaveAttribute("aria-sort", "ascending");

    /* Mayús+clic: un desempate, que dice su lugar. */
    /* One `user` keeps the key held between the calls; the bare helpers start fresh. */
    const user = userEvent.setup();
    await user.keyboard("{Shift>}");
    await user.click(within(header("cliente")).getByRole("button"));
    await user.keyboard("{/Shift}");
    await expect(within(header("cliente")).getByRole("button")).toHaveAccessibleName(
      /orden 2, ascendente/,
    );
    await expect(header("fecha")).toHaveAttribute("aria-sort", "ascending");

    /* La barra cuenta los dos, y agrega un tercero. */
    await userEvent.click(canvas.getByRole("button", { name: /fecha \+1/ }));
    const panel = within(await within(document.body).findByRole("dialog"));
    /* What it opens is fetched the first time. */
    await expect(await panel.findAllByRole("row")).toHaveLength(2);
    await userEvent.click(panel.getByRole("button", { name: /Agregar criterio/ }));
    await userEvent.click(
      await within(document.body).findByRole("menuitem", { name: "vendedor" }),
    );
    await expect(panel.getAllByRole("row")).toHaveLength(3);
    await expect(canvas.getByTestId("orden")).toHaveTextContent(
      "date asc · customer asc · salesperson asc",
    );

    /* Invertir el primero, en su lugar. */
    await userEvent.click(panel.getByRole("button", { name: /Invertir el orden por fecha/ }));
    await expect(canvas.getByTestId("orden")).toHaveTextContent(
      "date desc · customer asc · salesperson asc",
    );

    /* Las filas quedaron en ese orden: la primera es la que el mismo criterio pone primero. */
    const first = [...ITEMS].sort(
      compareBy<Item>(
        [
          { key: "date", direction: "desc" },
          { key: "customer", direction: "asc" },
          { key: "salesperson", direction: "asc" },
        ],
        (key) => POR_VARIOS.find((one) => one.field === key)?.value,
      ),
    )[0]!;
    await expect(canvas.getAllByRole("row")[1]).toHaveTextContent(orderName(first));

    /* Quitar uno. */
    await userEvent.click(panel.getByRole("button", { name: /Quitar el orden por cliente/ }));
    await expect(canvas.getByTestId("orden")).toHaveTextContent(
      "date desc · salesperson asc",
    );
  },
  render: function Render() {
    const [sort, setSort] = useState<SortState[]>([]);
    const [present, setPresent] = useState<ListPresent>("table");
    return (
      <div className="flex flex-col gap-3 bg-ground p-8">
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<Item>
            items={ITEMS.slice(0, 24)}
            keyOf={(d) => d.id}
            present={present}
            onPresentChange={setPresent}
            sort={sort}
            onSortChange={setSort}
            sortable={POR_VARIOS}
          >
            <List.Bar>
              <List.Identity title="Pedidos" />
            </List.Bar>
            <List.Table<Item>
              columns={[
                {
                  id: "name",
                  header: "pedido",
                  value: (d: Item) => orderName(d),
                  sortable: false,
                },
                { id: "date", header: "fecha", value: (d: Item) => d.date },
                { id: "customer", header: "cliente", value: (d: Item) => d.customer },
                { id: "salesperson", header: "vendedor", value: (d: Item) => d.salesperson },
                {
                  id: "total",
                  header: "total (Bs.)",
                  value: (d: Item) => d.total,
                  decimals: 2,
                  numeric: true,
                },
              ]}
            />
            <List.Rows<Item>
              header={{
                name: "pedido · cliente",
                meta: "líneas · fecha · total",
                tags: "estado",
              }}
              row={filaDe}
            />
          </List>
        </div>
        <p className="text-micro text-muted">
          el orden que recibe la aplicación:{" "}
          <code data-testid="orden" className="font-mono text-ink">
            {sort.length === 0
              ? "como llegaron"
              : sort.map((one) => `${one.key} ${one.direction}`).join(" · ")}
          </code>
        </p>
      </div>
    );
  },
};

/**
 * **Agrupado en el servidor: el botón dice lo que trae.** Cada montón llega contado entero
 * —«96»— con su primera página. El botón no promete los 94 que faltan: dice cuántos trae
 * una vez («Ver 2 más de 94»), porque eso es lo que pasa al tocarlo. Y cuando el montón
 * llega al tope de filas que la aplicación guarda (`more: false`), el botón se va y el
 * montón dice cuántas muestra de cuántas cuenta — un botón que no hace nada era el bug.
 */
export const AgrupadoEnElServidor: Story = {
  render: function Render() {
    const [shown, setShown] = useState<Record<string, number>>({});
    const piles: Pile<Item>[] = (["quotation", "order", "invoiced"] as const).map((stage) => {
      const held = ITEMS.filter((d) => d.stage === stage);
      const limit = Math.min(TOPE, held.length);
      const count = shown[stage] ?? PAGINA;
      const next = Math.min(PAGINA, limit - count);
      return {
        path: [stage],
        depth: 0,
        field: "stage",
        key: stage,
        label: LABEL[stage],
        count: CONTADOS[stage],
        items: held.slice(0, count),
        piles: [],
        more: next > 0 ? next : false,
      };
    });
    return (
      <div className="bg-ground p-8">
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<Item>
            items={piles.flatMap((p) => p.items)}
            keyOf={(d) => d.id}
            group={{
              levels: [{ field: "stage" }],
              of: (d) => d.stage,
              piles,
              onMore: (pile) =>
                setShown((now) => ({
                  ...now,
                  [pile.key]: (now[pile.key] ?? PAGINA) + (pile.more || 0),
                })),
            }}
          >
            <List.Bar>
              <List.Identity title="Pedidos por estado" />
            </List.Bar>
            <List.Rows<Item> row={filaDe} />
            <List.Table<Item> columns={COLUMNAS} />
          </List>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* «order» counts 96 and holds 2: one press brings 2 of the 94 left. */
    await userEvent.click(canvas.getByRole("button", { name: "Ver 2 más de 94" }));
    /* Four held — the cap: no button that does nothing, the pile says what it shows. */
    await expect(canvas.getByText("Se muestran 4 de 96")).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /de 92/ })).toBeNull();
  },
};

/* The register grouped by customer, as a server pages it: the groups come by pages of
   three, and each group brings its first order. */
const CLIENTES = [...new Set(ITEMS.map((d) => d.customer))].sort((a, b) =>
  a.localeCompare(b, "es"),
);
const GRUPOS_POR_PAGINA = 2;

/* The state reads as the table's tag in every presentation — the sheet derives it. */
const COLUMNAS_CON_ESTADO = COLUMNAS.map((column) =>
  column.id === "stage"
    ? {
        ...column,
        tone: (d: Item) =>
          d.stage === "invoiced" ? "good" : d.stage === "order" ? "info" : "neutral",
        look: "tag" as const,
      }
    : column,
);

function PadronPorCliente({ present }: { present: ListPresent }) {
  const [grupos, setGrupos] = useState(GRUPOS_POR_PAGINA);
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(new Set());
  const piles: Pile<Item>[] = CLIENTES.slice(0, grupos).map((cliente) => {
    const held = ITEMS.filter((d) => d.customer === cliente);
    return {
      path: [cliente],
      depth: 0,
      field: "customer",
      key: cliente,
      label: cliente,
      count: held.length,
      items: abiertos.has(cliente) ? held : held.slice(0, 1),
      piles: [],
    };
  });
  const left = CLIENTES.length - grupos;
  return (
    <div className="bg-ground p-8">
      <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
        <List<Item>
          items={piles.flatMap((p) => p.items)}
          keyOf={(d) => d.id}
          present={present}
          group={{
            levels: [{ field: "customer" }],
            of: (d) => d.customer,
            piles,
            onMore: (pile) => setAbiertos((now) => new Set([...now, pile.key])),
            pilesCount: CLIENTES.length,
            morePiles: Math.min(GRUPOS_POR_PAGINA, left),
            onMorePiles: () => setGrupos((n) => n + GRUPOS_POR_PAGINA),
          }}
        >
          <List.Bar>
            <List.Identity title="Pedidos por cliente" />
          </List.Bar>
          <List.Rows<Item> row={filaDe} />
          <List.Table<Item> columns={COLUMNAS_CON_ESTADO} />
        </List>
      </div>
    </div>
  );
}

/**
 * **Los grupos también se paginan.** Agrupado por cliente, un padrón tiene cientos de grupos y
 * el servidor trae la primera página de ellos. Después del último grupo, «Ver 2 grupos más de
 * N» pide la siguiente (`pilesCount`, `morePiles`, `onMorePiles`); dentro de cada grupo, «Ver
 * N más» sigue pidiendo sus filas. El estado se lee como etiqueta (`look: "tag"`), no como una
 * mancha detrás de una palabra.
 */
export const GruposPaginados: Story = {
  render: () => <PadronPorCliente present="table" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const left = CLIENTES.length - GRUPOS_POR_PAGINA;
    await userEvent.click(
      canvas.getByRole("button", { name: `Ver ${GRUPOS_POR_PAGINA} grupos más de ${left}` }),
    );
    await expect(
      canvas.getByText(CLIENTES[GRUPOS_POR_PAGINA]!, { selector: "td *, td" }),
    ).toBeInTheDocument();
    await expect(canvasElement.querySelector('[data-ui="tag"]')).not.toBeNull();
  },
};

/**
 * **En la planilla, lo mismo.** La planilla agrupada dibujaba la primera página de cada grupo
 * y callaba el resto. Ahora el pie de cada grupo y el de los grupos son filas de otra clase —
 * como las bandas —, así la planilla sigue virtualizada; el botón queda pegado a la izquierda
 * aunque la grilla se desplace.
 */
export const GruposPaginadosEnLaPlanilla: Story = {
  render: () => <PadronPorCliente present="sheet" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const masDeUno = CLIENTES.find((c) => ITEMS.filter((d) => d.customer === c).length > 1);
    if (masDeUno !== undefined && CLIENTES.indexOf(masDeUno) < GRUPOS_POR_PAGINA) {
      await expect(
        canvas.getAllByRole("button", { name: /^Ver \d+ más$/ }).length,
      ).toBeGreaterThan(0);
    }
    const left = CLIENTES.length - GRUPOS_POR_PAGINA;
    await userEvent.click(
      canvas.getByRole("button", { name: `Ver ${GRUPOS_POR_PAGINA} grupos más de ${left}` }),
    );
    await expect(canvas.getByText(CLIENTES[GRUPOS_POR_PAGINA]!)).toBeInTheDocument();
  },
};

/**
 * **Una lista que se escribe.** La lista editable de Odoo para una tabla de configuración:
 * «Agregar» —abajo, o «Nueva tasa» en la barra— pone una fila con un control en cada columna
 * que declaró `input`, con el cursor en el nombre. `Tab` recorre la fila y, pasado el último
 * campo, guarda la tasa y empieza otra; `Enter` guarda; `Escape` la descarta, y una fila que
 * se deja sin escribir se va sola. Una tasa sin nombre no se guarda: la fila se queda.
 *
 * Las tasas que ya existen no se tocan acá: la lista no pierde el orden, la selección ni las
 * columnas que se esconden, que una tabla editada fila por fila no tiene.
 */
export const ListaEditable: Story = {
  render: function Render() {
    const [tasas, setTasas] = useState<Tasa[]>(TASAS);
    const [draft, setDraft] = useState<Tasa | null>(null);
    const [siguiente, setSiguiente] = useState(4);
    const create = {
      draft,
      label: "Agregar una tasa",
      onStart: () => {
        setDraft({
          id: `t${siguiente}`,
          nombre: "",
          aplica: "ventas",
          porcentaje: null,
          cuenta: "",
        });
        setSiguiente((n) => n + 1);
      },
      onChange: setDraft,
      onCommit: (t: Tasa) => {
        if (t.nombre.trim() === "") return;
        setTasas((all) => [...all, t]);
        setDraft(null);
      },
      onCancel: () => setDraft(null),
    };
    return (
      <div className="bg-ground p-8">
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<Tasa>
            items={tasas}
            keyOf={(t) => t.id}
            present="table"
            empty={{ sentence: "Todavía no hay tasas de impuesto." }}
          >
            <List.Bar>
              <List.Identity
                title="Impuestos"
                description="las tasas que se aplican a ventas y compras"
              />
              <List.Actions>
                <Button
                  role="primary"
                  size="sm"
                  onClick={create.onStart}
                  disabled={draft !== null}
                >
                  Nueva tasa
                </Button>
              </List.Actions>
            </List.Bar>
            <List.Rows<Tasa> row={(t) => ({ name: t.nombre })} />
            <List.Table<Tasa>
              create={create}
              columns={[
                {
                  id: "nombre",
                  header: "nombre",
                  value: (t: Tasa) => t.nombre,
                  input: (t: Tasa, set: (next: Tasa) => void) => (
                    <TextInput
                      aria-label="Nombre"
                      value={t.nombre}
                      onChange={(v) => set({ ...t, nombre: v })}
                    />
                  ),
                },
                {
                  id: "aplica",
                  header: "aplica a",
                  value: (t: Tasa) => t.aplica,
                  input: (t: Tasa, set: (next: Tasa) => void) => (
                    <Select
                      aria-label="Aplica a"
                      value={t.aplica}
                      options={APLICA}
                      onChange={(v) => set({ ...t, aplica: v })}
                    />
                  ),
                },
                {
                  id: "porcentaje",
                  header: "%",
                  numeric: true,
                  width: 120,
                  value: (t: Tasa) => (t.porcentaje === null ? null : t.porcentaje),
                  input: (t: Tasa, set: (next: Tasa) => void) => (
                    <NumberInput
                      aria-label="Porcentaje"
                      value={t.porcentaje}
                      min={0}
                      max={100}
                      onChange={(v) => set({ ...t, porcentaje: v })}
                    />
                  ),
                },
                {
                  id: "cuenta",
                  header: "cuenta contable",
                  value: (t: Tasa) => CUENTAS.find((c) => c.id === t.cuenta)?.name ?? "",
                  input: (t: Tasa, set: (next: Tasa) => void) => (
                    <Picker
                      aria-label="Cuenta contable"
                      items={CUENTAS}
                      value={t.cuenta}
                      onChange={(id) => set({ ...t, cuenta: id })}
                      placeholder="Buscá la cuenta o su código…"
                    />
                  ),
                },
              ]}
            />
          </List>
        </div>
      </div>
    );
  },
};

/* The record goes in front of `before`, or to the end: the one move `onReorder` answers. */
function moveBefore<T extends { id: string }>(
  all: readonly T[],
  id: string,
  before: string | null,
) {
  const moving = all.find((one) => one.id === id);
  if (moving === undefined) return [...all];
  const rest = all.filter((one) => one.id !== id);
  const at = before === null ? rest.length : rest.findIndex((one) => one.id === before);
  return [...rest.slice(0, at), moving, ...rest.slice(at)];
}

/**
 * **Ordenada a mano.** Las tasas se aplican en el orden en que están (la `sequence` de Odoo), y
 * ese orden lo pone una persona: el agarre al principio de cada fila la arrastra —una línea
 * dice dónde va a caer— o, con el teclado, Alt + ↑ / ↓ sobre el agarre. Es el mismo arrastre
 * que el de las líneas de un documento (`EditableTable`): un gesto, un comportamiento.
 *
 * La aplicación recibe UN movimiento —«esta fila, delante de esa» (o al final)—, no la lista
 * entera: es lo que es arrastrar, y sigue siendo cierto en una página de una lista más larga.
 * Ordenada por una columna, el agarre se va: lo que se ve ya no es el orden que se cambia.
 */
export const OrdenadaAMano: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const order = () =>
      [...canvasElement.querySelectorAll("tbody tr[data-row-id]")].map((row) =>
        row.getAttribute("data-row-id"),
      );
    const before = order();

    /* Alt + ↓ moves the first one down, and the focus stays on its grip to move it again. */
    const grip = canvas.getAllByRole("button", { name: "Mover la fila" })[0]!;
    grip.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(order()).toEqual([before[1], before[0], ...before.slice(2)]);
    await expect(canvas.getByTestId("movida")).toHaveTextContent(
      `${before[0]} → ${before[2]}`,
    );
    await expect(document.activeElement?.closest("tr")).toHaveAttribute(
      "data-row-id",
      before[0]!,
    );

    /* Sorted by a column, the sort decides: no grip. */
    const header = canvas.getByRole("columnheader", { name: /nombre/ });
    await userEvent.click(within(header).getByRole("button"));
    await expect(canvas.queryAllByRole("button", { name: "Mover la fila" })).toHaveLength(0);
  },
  render: function Render() {
    const [tasas, setTasas] = useState<Tasa[]>([
      ...TASAS,
      {
        id: "t4",
        nombre: "RC-IVA 13 %",
        aplica: "compras",
        porcentaje: 13,
        cuenta: "2.1.03.03",
      },
    ]);
    const [sort, setSort] = useState<SortState[]>([]);
    const [movida, setMovida] = useState("ninguna todavía");
    return (
      <div className="flex flex-col gap-3 bg-ground p-8">
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<Tasa>
            items={
              sort.length === 0
                ? tasas
                : [...tasas].sort(compareBy<Tasa>(sort, (key) => (t) => t[key as keyof Tasa]))
            }
            keyOf={(t) => t.id}
            present="table"
            sort={sort}
            onSortChange={setSort}
          >
            <List.Bar>
              <List.Identity
                title="Impuestos"
                description="se aplican en este orden: arrastrá una fila para cambiarlo"
              />
            </List.Bar>
            <List.Rows<Tasa> row={(t) => ({ name: t.nombre })} />
            <List.Table<Tasa>
              onReorder={(id, before) => {
                setTasas((all) => moveBefore(all, id, before));
                setMovida(`${id} → ${before ?? "al final"}`);
              }}
              columns={[
                { id: "nombre", header: "nombre", value: (t: Tasa) => t.nombre },
                { id: "aplica", header: "aplica a", value: (t: Tasa) => t.aplica },
                {
                  id: "porcentaje",
                  header: "%",
                  numeric: true,
                  width: 120,
                  value: (t: Tasa) => (t.porcentaje === null ? null : t.porcentaje),
                },
              ]}
            />
          </List>
        </div>
        <p className="text-micro text-muted">
          el movimiento que recibe la aplicación:{" "}
          <code data-testid="movida" className="font-mono text-ink">
            {movida}
          </code>
        </p>
      </div>
    );
  },
};

const POR_PAGINA = 3;

/**
 * **Un grupo se recorre por páginas, como en Odoo.** Abierto, la línea del grupo dice qué filas
 * muestra de cuántas — «1–3 / N» — y sus flechas pasan a la página anterior o siguiente en lugar
 * de las que están (`onPage`, `Pile.from`). Abajo sigue «Ver N más», para quien bajó y quiere
 * sumar las siguientes sin perder las que lee.
 */
export const UnGrupoSePagina: Story = {
  render: function Render() {
    const [desde, setDesde] = useState<Record<string, number>>({});
    const [sumadas, setSumadas] = useState<Record<string, number>>({});
    const piles: Pile<Item>[] = (["quotation", "order", "invoiced"] as const).map((stage) => {
      const held = ITEMS.filter((d) => d.stage === stage);
      const from = desde[stage] ?? 0;
      const cuantas = POR_PAGINA + (sumadas[stage] ?? 0);
      const items = held.slice(from, from + cuantas);
      const left = held.length - from - items.length;
      return {
        path: [stage],
        depth: 0,
        field: "stage",
        key: stage,
        label: LABEL[stage],
        count: held.length,
        items,
        piles: [],
        from,
        more: left > 0 ? Math.min(POR_PAGINA, left) : false,
      };
    });
    return (
      <div className="bg-ground p-8">
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<Item>
            items={piles.flatMap((p) => p.items)}
            keyOf={(d) => d.id}
            group={{
              levels: [{ field: "stage" }],
              of: (d) => d.stage,
              piles,
              onPage: (pile, step) => {
                setSumadas((now) => ({ ...now, [pile.key]: 0 }));
                setDesde((now) => ({
                  ...now,
                  [pile.key]: Math.max(0, (now[pile.key] ?? 0) + step * POR_PAGINA),
                }));
              },
              onMore: (pile) =>
                setSumadas((now) => ({
                  ...now,
                  [pile.key]: (now[pile.key] ?? 0) + (pile.more || 0),
                })),
            }}
          >
            <List.Bar>
              <List.Identity title="Pedidos por estado" />
            </List.Bar>
            <List.Table<Item> columns={COLUMNAS} />
          </List>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pager = () => canvasElement.querySelector<HTMLElement>('[data-ui="pile.pager"]')!;
    // The first pile that holds more than a page says which of its rows it shows: «1–3/5».
    const total = Number(/\/\s*(\d+)/.exec(pager().textContent ?? "")?.[1]);
    await expect(pager()).toHaveTextContent(new RegExp(`^1.3\\s*/\\s*${total}$`));
    const enElPager = within(pager());
    await expect(enElPager.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    await userEvent.click(enElPager.getByRole("button", { name: "Página siguiente" }));
    // Its next page, in place of the first — and the pile still open.
    await expect(pager()).toHaveTextContent(
      new RegExp(`^4.${Math.min(6, total)}\\s*/\\s*${total}$`),
    );
    await expect(enElPager.getByRole("button", { name: "Página anterior" })).toBeEnabled();
    // Back on the first page, «Ver más» is still under it: it adds the next rows to the ones
    // being read, for whoever scrolled down.
    await userEvent.click(enElPager.getByRole("button", { name: "Página anterior" }));
    await expect(pager()).toHaveTextContent(new RegExp(`^1.3\\s*/\\s*${total}$`));
    await expect(
      canvas.getAllByRole("button", { name: /^Ver \d+ más/ }).length,
    ).toBeGreaterThan(0);
  },
};

/** Los grupos los contó el servidor y ninguno está abierto: no hay filas en mano, y la lista
 *  **no está vacía**. Las filas de cada grupo se leen al abrirlo. */
export const GruposCerradosSinFilas: Story = {
  render: () => (
    <div className="bg-ground p-8">
      <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
        <List<Item>
          items={[]}
          keyOf={(d) => d.id}
          group={{
            levels: [{ field: "stage" }],
            of: (d) => d.stage,
            piles: [
              {
                key: "order",
                path: ["order"],
                depth: 0,
                field: "stage",
                piles: [],
                label: "Pedidos",
                count: 42,
                items: [],
              },
              {
                key: "invoiced",
                path: ["invoiced"],
                depth: 0,
                field: "stage",
                piles: [],
                label: "Facturados",
                count: 18,
                items: [],
              },
            ],
            collapsed: ["order", "invoiced"],
          }}
        >
          <List.Bar>
            <List.Identity title="Pedidos por estado" />
          </List.Bar>
          <List.Table<Item> columns={COLUMNAS} />
        </List>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Facturados")).toBeVisible();
    await expect(canvas.queryByText("Todavía no hay nada.")).toBeNull();
  },
};

/* What a row holds is mounted when it opens: the story counts how many were. */
const mounted: string[] = [];

function Deliveries({ order }: { order: Item }) {
  useEffect(() => {
    mounted.push(order.id);
  }, [order.id]);
  return (
    <ul aria-label={`Entregas de ${order.number}`} className="flex flex-col gap-1 text-meta">
      {order.deliveries.map((_, index) => (
        <li key={index}>{`Entrega ${index + 1} de ${order.deliveries.length}`}</li>
      ))}
    </ul>
  );
}

function WithDetail({ onOpen, rows = ITEMS }: { onOpen: () => void; rows?: Item[] }) {
  return (
    <div className="bg-ground p-8">
      <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
        <List<Item> items={rows} keyOf={(d) => d.id} onOpen={onOpen}>
          <List.Bar>
            <List.Identity title="Pedidos y sus entregas" />
          </List.Bar>
          <List.Table<Item>
            columns={COLUMNAS}
            totals
            detail={(order) =>
              order.deliveries.length === 0 ? null : <Deliveries order={order} />
            }
          />
        </List>
      </div>
    </div>
  );
}

const openRecord = fn();

/**
 * **Lo que cada fila tiene adentro, sin salir de la lista.** La flecha despliega las entregas
 * del pedido debajo de su fila, y se pueden dejar varios abiertos para compararlos. Tocar la
 * fila sigue abriendo el pedido. Un pedido sin entregas no lleva flecha.
 *
 * El detalle es un componente de la pantalla y se arma **al abrir la fila**: si pregunta al
 * servidor, pregunta por las que se abrieron y no por la página entera.
 */
export const FilaConDetalle: Story = {
  beforeEach: () => {
    mounted.length = 0;
    openRecord.mockClear();
  },
  render: () => <WithDetail onOpen={openRecord} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const delivering = ITEMS.filter((order) => order.deliveries.length > 0);
    const arrows = canvas.getAllByRole("button", { name: "Detalle de la fila" });
    await expect(arrows).toHaveLength(delivering.length);
    await expect(delivering.length).toBeLessThan(ITEMS.length);
    await expect(mounted).toHaveLength(0);

    await userEvent.click(arrows[0]!);
    await userEvent.click(arrows[1]!);
    await expect(arrows[0]).toHaveAttribute("aria-expanded", "true");
    for (const order of delivering.slice(0, 2))
      await expect(
        canvas.getByRole("list", { name: `Entregas de ${order.number}` }),
      ).toBeVisible();
    await expect(new Set(mounted)).toEqual(
      new Set(delivering.slice(0, 2).map((one) => one.id)),
    );
    await expect(openRecord).not.toHaveBeenCalled();

    await userEvent.click(arrows[0]!);
    await expect(
      canvas.queryByRole("list", { name: `Entregas de ${delivering[0]!.number}` }),
    ).toBeNull();
  },
};

const HUNDREDS: Item[] = Array.from({ length: 400 }, (_, index) => {
  const order = ITEMS.find((one) => one.deliveries.length > 0)!;
  return { ...order, id: `muchos-${index}`, number: `P-${index}` };
});

/** Con cientos de filas la tabla dibuja sólo las que se ven: el detalle abierto ocupa su
 *  lugar entre ellas. */
export const FilaConDetalleEntreCientos: Story = {
  render: () => <WithDetail onOpen={openRecord} rows={HUNDREDS} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table");
    const before = Number(table.getAttribute("aria-rowcount"));
    await waitFor(() =>
      expect(
        canvas.getAllByRole("button", { name: "Detalle de la fila" }).length,
      ).toBeLessThan(200),
    );
    await userEvent.click(canvas.getAllByRole("button", { name: "Detalle de la fila" })[1]!);
    await expect(await canvas.findByRole("list", { name: "Entregas de P-1" })).toBeVisible();
    await expect(Number(table.getAttribute("aria-rowcount"))).toBe(before + 1);
  },
};

const retry = fn();

/** Una lista que no se pudo leer lo dice y ofrece **preguntar de nuevo**, sin recargar la
 *  pantalla. Sin `onRetry` queda sólo el aviso. */
export const NoSePudoLeer: Story = {
  beforeEach: () => {
    retry.mockClear();
  },
  render: () => (
    <div className="bg-ground p-8">
      <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
        <List<Item>
          items={[]}
          keyOf={(d) => d.id}
          state={{ error: "El servidor no respondió.", onRetry: retry }}
        >
          <List.Bar>
            <List.Identity title="Pedidos" />
          </List.Bar>
          <List.Table<Item> columns={COLUMNAS} />
        </List>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Reintentar" }));
    await expect(retry).toHaveBeenCalledOnce();
  },
};
