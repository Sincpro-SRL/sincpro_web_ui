import {
  at,
  type BuiltGrouping,
  conditionCriteria,
  CriteriaBuilder,
  type CriteriaPath,
  Dialog,
  FilterBuilder,
  filterCriteria,
  grainName,
  GroupingLevels,
  type GroupLevel,
  hasNamed,
  levelsOf,
  type ModelDefinition,
  queryField,
  type RecordBrowse,
  SearchBar,
  type SearchCriteria,
  SearchProvider,
  selectionOf,
  toggleNamed,
  useGroupingControl,
  valuesCriteria,
  withLevels,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { RecordChooser } from "../../support/erp-chooser";
import {
  INVOICE_SEARCH_MODEL,
  loadInvoiceModel,
  searchInvoiceRecords,
} from "../../support/erp-search";

const FACETAS = [
  { id: "number", label: "número" },
  { id: "customer", label: "cliente" },
  { id: "salesperson", label: "vendedor" },
];

const FILTROS = [
  {
    options: [
      { id: "draft", label: "sólo borradores" },
      { id: "posted", label: "sólo publicadas", checked: true },
      { id: "overdue", label: "sólo vencidas" },
    ],
  },
  {
    options: [
      { id: "grande", label: "más de Bs. 10.000", checked: true },
      { id: "chico", label: "menos de Bs. 1.000" },
      { id: "sin", label: "sin pagos registrados" },
    ],
  },
];

/** Por qué se puede partir. `invoice_date` declara SUS granos: es una fecha, y
 *  una fecha sin grano parte por instante — un montón por fila, que es no
 *  agrupar. */
const AGRUPABLES = [
  { field: "state", label: "estado" },
  { field: "salesperson", label: "vendedor" },
  {
    field: "invoice_date",
    label: "Fecha de factura",
    grains: ["day", "week", "month", "quarter", "year"] as const,
  },
];

/** Las dos condiciones que los filtros declarados de esta historia usan. */
const ESTADO = (value: string) => ({ field: "state", operator: "=", value });
const TOTAL = (value: number) => ({ field: "amount_total", operator: ">", value });

/** Cómo se lee un nivel: el rótulo del campo y, si es fecha, su grano. El del
 *  campo lo sabe el dominio; el del grano, la copia — el mismo `grainName` que
 *  usa el resto, y no el nombre crudo del corte. */
function nombreDelNivel(level: GroupLevel): string {
  const campo = AGRUPABLES.find((one) => one.field === level.field)?.label ?? level.field;
  return level.grain === undefined
    ? campo
    : `${campo} · ${grainName(level.grain).toLocaleLowerCase()}`;
}

const FAVORITOS = [
  {
    options: [
      { id: "f1", label: "vencidas grandes", hint: "vencida · más de Bs. 10.000" },
      { id: "f2", label: "por cobrar de Carla", hint: "publicada · vendedor Carla Rojas" },
    ],
  },
  { options: [{ id: "nuevo", label: "Guardar la búsqueda actual…" }] },
];

const meta = {
  title: "3 · Componentes/Búsqueda/Barra, filtros y agrupador",
  component: SearchBar,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Buscar es preguntar DÓNDE, no sólo qué. Todo lo puesto es una instancia y vive ADENTRO del campo: los niveles de agrupado a la izquierda, encadenados, y los recortes a la derecha con su anidado. Cómo se juntan se lee y se toca —«todas», «cualquiera», «ninguna»— y cada ficha se saca o se abre en el constructor. Odoo lo cuelga de un chevron; acá el disparador es un ícono de filtro con su contador.",
      },
    },
  },
} satisfies Meta<typeof SearchBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/* Sin envolver en una copia propia: el castellano del sistema lo instala el
   preview, una vez y para todas las historias. Envolver acá era una tercera
   tabla con las mismas palabras —y ya decía «T{n} {year}» donde el sistema dice
   «T{n} de {year}»—. */
function Caja({ children }: { children: React.ReactNode }) {
  return <div className="rounded-box border border-line bg-surface p-4">{children}</div>;
}

/** Apretá el ícono de filtro y marcá un recorte: aterriza como ficha. Dos
 *  recortes puestos se cruzan con «todas» —se ve, es la palabra del nodo— y quien
 *  quiera «cualquiera» la toca y la cambia ahí mismo. La cruz saca el recorte. */
/** Cómo abre agrupada «Probar»: por estado, y adentro por mes de la fecha. */
const NIVELES_INICIALES: GroupLevel[] = [
  { field: "state" },
  { field: "invoice_date", grain: "month" },
];

export const Probar: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    /* UNA SOLA LISTA. Los niveles, los filtros con nombre, los recortes de fecha
       y lo que se escriba a mano son todos instancias: por eso el panel no lleva
       un estado propio de qué está tildado —la marca sale de lo puesto— y la
       barra no lleva tres props distintas. */
    /* Agrupada desde el principio: la barra lo dice desde el principio («⧉ estado › fecha
       · mes»), no recién cuando alguien toca el panel. */
    const [criteria, setCriteria] = useState<SearchCriteria[]>(() =>
      withLevels(
        [
          filterCriteria(
            { field: "product_names", operator: "contains", value: "licencia" },
            "productos incluye licencia",
          ),
        ],
        NIVELES_INICIALES,
        nombreDelNivel,
      ),
    );
    const [constructor, setConstructor] = useState(false);
    const grouping = useGroupingControl({
      levels: levelsOf(criteria),
      onLevelsChange: (levels) =>
        setCriteria((current) => withLevels(current, levels, nombreDelNivel)),
    });

    /* Los filtros que la lista declara, con su condición ya pensada: es lo único
       que los distingue de uno escrito a mano. */
    /* Los del estado son UNA pregunta (`group`): juntos se suman, «sólo publicadas o sólo
       vencidas»; con el monto se cruzan. */
    const DECLARADOS = [
      {
        id: "posted",
        label: "sólo publicadas",
        group: "estado",
        selection: ESTADO("publicada"),
      },
      {
        id: "overdue",
        label: "sólo vencidas",
        group: "estado",
        selection: ESTADO("vencida"),
      },
      { id: "grande", label: "más de Bs. 10.000", selection: TOTAL(10000) },
    ];

    const filtros = [
      DECLARADOS.filter((one) => one.group === "estado"),
      DECLARADOS.filter((one) => one.group === undefined),
    ].map((grupo) => ({
      options: grupo.map((one) => ({
        id: one.id,
        label: one.label,
        checked: hasNamed(criteria, one.id),
      })),
    }));

    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          placeholder="buscar una factura, o # para elegir el campo…"
          filters={filtros}
          grouping={<GroupingLevels fields={AGRUPABLES} control={grouping} />}
          favorites={FAVORITOS}
          onOpenBuilder={() => setConstructor(true)}
          onFilterSelect={(id) => {
            const uno = DECLARADOS.find((each) => each.id === id);
            if (uno !== undefined) setCriteria(toggleNamed(criteria, uno, { or: "o" }));
          }}
        />
        {/* El constructor de criteria, que es donde una pregunta que nadie
            previó se escribe entera — con su árbol y su JSON al lado. Se abre
            desde el pie del panel y desde cualquier instancia puesta. */}
        {constructor ? (
          <Dialog
            open
            width="lg"
            title="Constructor de criteria"
            onClose={() => setConstructor(false)}
          >
            <CriteriaBuilder
              model={MODELO}
              initial={{
                ...(selectionOf(criteria) === undefined
                  ? {}
                  : { selection: selectionOf(criteria)! }),
              }}
              onApply={() => setConstructor(false)}
              onCancel={() => setConstructor(false)}
            />
          </Dialog>
        ) : null}
        <p className="mt-4 max-w-prose text-meta text-muted">
          Todo lo puesto es una instancia: los niveles a la izquierda, los filtros a la
          derecha con su anidado. Escribí <code>#and</code> para abrir un grupo y meter
          adentro lo que sigue; tocá cualquier ficha para abrirla en el constructor.
        </p>
        <p className="mt-2 max-w-prose font-mono text-micro text-muted">
          lo que viaja:{" "}
          <span className="text-ink">{JSON.stringify(selectionOf(criteria) ?? null)}</span>
        </p>
      </Caja>
    );
  },
};

/** Sin nada puesto: el disparador está apagado porque no hay nada escondido. */
export const Vacia: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    const vacio = useGroupingControl();
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          placeholder="buscar una factura…"
          filters={FILTROS}
          grouping={<GroupingLevels fields={AGRUPABLES} control={vacio} />}
          favorites={FAVORITOS}
        />
      </Caja>
    );
  },
};

/** En un panel angosto —o en un teléfono— las tres columnas se apilan solas y
 *  el panel queda como una hoja emergente. No hay un segundo componente para
 *  móvil: es el mismo, envuelto. */
export const Angosta: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([
      filterCriteria(
        { field: "customer_name", operator: "like", value: "andina" },
        "cliente: andina",
      ),
      filterCriteria(ESTADO("publicada"), "sólo publicadas"),
    ]);
    const angosto = useGroupingControl({ levels: [{ field: "state" }] });
    return (
      <div style={{ width: 380 }}>
        <Caja>
          <SearchBar
            facets={FACETAS}
            criteria={criteria}
            onCriteriaChange={setCriteria}
            placeholder="Buscar…"
            filters={FILTROS}
            grouping={<GroupingLevels fields={AGRUPABLES} control={angosto} />}
            favorites={FAVORITOS}
          />
        </Caja>
      </div>
    );
  },
};

/** A narrow field on a wide screen — a list's bar shares its line with sort, columns and
 *  «New», so its field is often this narrow. The cuts panel is the SCREEN's width, not the
 *  field's: filters, grouping and favourites side by side, as in Odoo, opened toward the side
 *  with room. On a phone (`--container-cuts` is capped by the screen) they stack. */
export const AngostaEnPantallaAncha: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    const grouping = useGroupingControl({ levels: [] });
    return (
      <div className="min-h-96 rounded-box border border-line bg-surface p-4">
        <div style={{ width: 280 }}>
          <SearchBar
            facets={FACETAS}
            criteria={criteria}
            onCriteriaChange={setCriteria}
            placeholder="Buscar…"
            filters={FILTROS}
            grouping={<GroupingLevels fields={AGRUPABLES} control={grouping} />}
            favorites={FAVORITOS}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const boton = canvasElement.querySelector<HTMLButtonElement>("button[aria-expanded]");
    if (boton === null) throw new Error("the bar draws no cuts button");
    await userEvent.click(boton);
    const panel = await waitFor(() => {
      const id = boton.getAttribute("aria-controls");
      const encontrado = id === null ? null : canvasElement.ownerDocument.getElementById(id);
      expect(encontrado).not.toBeNull();
      return encontrado as HTMLElement;
    });
    const columnas = [...panel.children].filter((el) => el.classList.contains("flex-col"));
    expect(columnas).toHaveLength(3);
    // Side by side: the three columns start on the same line, wider together than the field.
    const alturas = new Set(columnas.map((c) => Math.round(c.getBoundingClientRect().top)));
    expect(alturas.size).toBe(1);
    expect(panel.getBoundingClientRect().width).toBeGreaterThan(280);
    // And inside the screen.
    expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
  },
};

/** The search Odoo users end up with: four grouping levels and four filters, one of them an
 *  «any». The grouping reads as ONE chain, each chip stops at its width, and past the fourth
 *  facet the rest fold into «+N» until somebody asks to see them. */
function muchos(): SearchCriteria[] {
  return [
    ...withLevels(
      [],
      [
        { field: "salesperson" },
        { field: "invoice_date", grain: "quarter" },
        { field: "invoice_date", grain: "month" },
        { field: "invoice_date", grain: "week" },
      ],
      nombreDelNivel,
    ),
    filterCriteria({ field: "move_type", operator: "=", value: "out_invoice" }, "Facturas"),
    {
      id: "estado",
      kind: "join",
      join: "any",
      of: [
        filterCriteria(ESTADO("publicada"), "Publicado"),
        filterCriteria(ESTADO("cancelada"), "Cancelado"),
      ],
    },
    filterCriteria({ field: "protected", operator: "=", value: false }, "No protegido"),
    filterCriteria(
      { field: "sin_state", operator: "in", value: ["sent", "unsent"] },
      "Facturado (SIN) o Facturado (SIN) — no enviado",
    ),
    filterCriteria(
      { field: "customer_name", operator: "like", value: "importadora" },
      "cliente contiene Importadora y Exportadora del Oriente Boliviano",
    ),
  ];
}

export const MuchosRecortes: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* With chips set the placeholder is gone, and the input keeps its name anyway. */
    await expect(canvas.getAllByRole("combobox", { name: "Buscar" })).toHaveLength(2);
    /* The panel button says what it opens and how many are set — not a bare «8». */
    const count = String(muchos().length);
    const panels = canvas.getAllByRole("button", {
      name: `Filtrar, agrupar y favoritos, ${count} puestos`,
    });
    await expect(panels).toHaveLength(2);
    for (const button of panels) await expect(button).toHaveTextContent(count);
    /* Wide: four facets show and «+2» names the two folded; pressing it unfolds them. */
    await userEvent.click(canvas.getByRole("button", { name: /^\+2: / }));
    await expect(canvas.getByRole("button", { name: "ver menos" })).toBeVisible();
    /* The grouping is one chip with one ×: it drops every level at once. */
    await userEvent.click(canvas.getAllByRole("button", { name: "Dejar de agrupar" })[0]!);
    await expect(canvas.getAllByRole("group", { name: /^agrupado por/ })).toHaveLength(1);
  },
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [ancho, setAncho] = useState<SearchCriteria[]>(muchos);
    const [angosto, setAngosto] = useState<SearchCriteria[]>(muchos);
    const nivelesAncho = useGroupingControl();
    const nivelesAngosto = useGroupingControl();
    return (
      <div className="flex flex-col gap-6">
        <Caja>
          <SearchBar
            facets={FACETAS}
            criteria={ancho}
            onCriteriaChange={setAncho}
            filters={FILTROS}
            grouping={<GroupingLevels fields={AGRUPABLES} control={nivelesAncho} />}
            onOpenBuilder={() => {}}
          />
        </Caja>
        <div style={{ width: 380 }}>
          <Caja>
            <SearchBar
              facets={FACETAS}
              criteria={angosto}
              onCriteriaChange={setAngosto}
              filters={FILTROS}
              grouping={<GroupingLevels fields={AGRUPABLES} control={nivelesAngosto} />}
            />
          </Caja>
        </div>
      </div>
    );
  },
};

/* ================================================================== *
 *  CON EL MODELO PUESTO: la barra deja de buscar texto y PREGUNTA.
 * ================================================================== */

/** El modelo tal como lo publica el servidor bajo `model_meta_data`: por campo,
 *  de qué tipo es, qué comparaciones acepta, qué valores puede tomar y —si es
 *  relacional— por qué columna se lo identifica. */
const MODELO: ModelDefinition = {
  aggregate: "invoice",
  identity: "id",
  fields: {
    name: { type: "string", nullable: false, sortable: true, ops: ["=", "!=", "like"] },
    amount_total: {
      type: "decimal",
      nullable: false,
      sortable: true,
      ops: ["=", "!=", ">", ">=", "<", "<="],
    },
    invoice_date: {
      type: "date",
      nullable: false,
      sortable: true,
      ops: ["=", ">", ">=", "<", "<="],
    },
    state: {
      type: "string",
      nullable: false,
      sortable: true,
      ops: ["=", "!="],
      choices: ["borrador", "publicada", "pagada", "vencida", "anulada"],
    },
    customer_id: {
      type: "many2one",
      nullable: true,
      sortable: false,
      ops: [],
      kind: "relation",
      relation: "cliente",
      identifiedBy: "customer_name",
    },
    customer_name: { type: "string", nullable: true, sortable: true, ops: ["=", "like"] },
    /* Un valor-objeto no se compara: `ops` vacío, así que la barra no lo ofrece. */
    tax_totals: { type: "json", nullable: true, sortable: false, ops: [], kind: "embedded" },
  },
  translations: {
    name: { default: "Factura" },
    labels: {
      name: { default: "número" },
      amount_total: { default: "total" },
      invoice_date: { default: "fecha" },
      state: { default: "estado" },
      customer_id: { default: "cliente" },
    },
  },
};

/**
 * **Una pregunta son tres pasos, y se pueden escribir en uno.**
 *
 * Probá, en este orden:
 *
 * - `#` → elegir el ATRIBUTO. Lo que sigue es el nombre de un campo y no un
 *   valor: «número» se escribe igual de las dos maneras, y con el numeral no hay
 *   nada que adivinar. Después se elige la comparación, y recién después el
 *   valor.
 * - `andina` → se ofrecen los campos que tienen letras adentro. Los números no:
 *   preguntarle «total contiene andina» a una columna de montos da cero.
 * - `=` → **todos**. Cualquier cosa se compara contra sí misma, así que la
 *   igualdad no discrimina por tipo.
 * - `>` → sólo lo que tiene ORDEN: números y fechas, antes de escribir el primer
 *   dígito. «Mayor que» sobre un texto es una comparación alfabética que nadie
 *   pidió.
 * - `<= 100` → queda un solo campo, con la comparación ya puesta. Lo que se
 *   escribe se LEE: el operador viene adelante y el valor atrás.
 * - `FAC/2026/*` → es un molde y no un texto. Pide lo que EMPIEZA con
 *   `FAC/2026/`, y viaja como `%` porque es lo que entiende el motor.
 * - `númer` → el campo aparece arriba para SEGUIR por él: elegirlo ofrece sus
 *   comparaciones, y recién después el valor.
 * - `cliente` → se busca por la columna que lo nombra, con el rótulo de la
 *   relación. La ficha dice «cliente», no «customer_name».
 *
 * Y en el paso del valor, un `*` convierte la igualdad en «contiene»: «igual a
 * FAC/*» busca un número que termine en asterisco, que no existe.
 *
 * Una ficha hecha se toca por partes: el campo vuelve al paso 1, la comparación
 * al 2, el valor se edita en su lugar.
 */
export const ConModelo: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([
      filterCriteria(
        { field: "amount_total", operator: "<=", value: 1000 },
        "total como mucho 1000",
      ),
      filterCriteria(
        { field: "customer_name", operator: "like", value: "%andina%" },
        "cliente contiene andina",
      ),
    ]);
    /* `null` es cerrado; una ruta vacía es «abierto sin nada marcado». */
    const [abierto, setAbierto] = useState<CriteriaPath | null>(null);
    const puesto = at(criteria, abierto ?? []);
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          model={MODELO}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          onOpenBuilder={(path) => setAbierto(path ?? [])}
          placeholder="preguntá algo, o # para elegir el campo…"
        />
        {/* TOCAR UNA INSTANCIA ABRE EL CONSTRUCTOR —el de verdad, con el árbol y
            el JSON al lado— parado sobre ella. Lo que se arma con fichas y lo
            que se escribe en el JSON son el mismo objeto. */}
        {abierto === null ? null : (
          <Dialog open width="lg" title="Editar el recorte" onClose={() => setAbierto(null)}>
            <CriteriaBuilder
              model={MODELO}
              focus={
                puesto?.kind === "filter" &&
                puesto.selection !== undefined &&
                "field" in puesto.selection
                  ? puesto.selection.field
                  : undefined
              }
              initial={
                selectionOf(criteria) === undefined
                  ? undefined
                  : { selection: selectionOf(criteria)! }
              }
              onApply={() => setAbierto(null)}
              onCancel={() => setAbierto(null)}
            />
          </Dialog>
        )}
        <p className="mt-4 max-w-prose text-meta text-muted">
          Nada de esto está escrito en la barra: los campos, sus comparaciones, sus valores
          posibles y la columna por la que se busca un relacional salen del modelo. Agregar un
          campo a la factura lo hace aparecer acá, con sus operadores, sin tocar una línea.
        </p>
      </Caja>
    );
  },
};

/** Dónde guarda esta historia lo buscado hace poco — se borra antes de cada pasada. */
const RECIENTES = "historia-teclado";

/**
 * **Todo desde el teclado.** La barra se usa sin mouse de punta a punta:
 *
 * - `/` desde cualquier lugar que no sea un campo enfoca la barra, y la barra vacía OFRECE:
 *   lo buscado hace poco y los campos por los que se puede buscar.
 * - Escribir «cli» dibuja en gris «ente»: `Tab` lo toma como campo.
 * - `←` con la barra vacía marca la última ficha; `← →` recorren, `Supr` quita (con
 *   «Deshacer», y `⌘Z`/`Ctrl+Z`), `Enter` edita el valor ahí mismo, `Esc` suelta.
 * - Una ficha que escribió la barra se lee en partes —campo, comparación, valor— y cada una se
 *   toca sola: la comparación abre las del campo, el valor se edita en el lugar.
 * - `⌥↓`/`Alt+↓` abre el panel con su primera opción enfocada: `↑ ↓` dentro de una columna,
 *   `← →` entre columnas, una letra salta. `⌘↵`/`Ctrl+↵` abre la búsqueda avanzada.
 */
export const DesdeElTeclado: Story = {
  name: "Desde el teclado",
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  beforeEach: () => {
    try {
      window.localStorage.removeItem(`sincpro-web-ui:search-recent:${RECIENTES}`);
    } catch {
      /* Sin almacenamiento: no hay nada que borrar. */
    }
  },
  render: function Render() {
    const total = queryField(MODELO, "amount_total", "es")!;
    const [criteria, setCriteria] = useState<SearchCriteria[]>(() => [
      conditionCriteria(total, "<=", "1000"),
    ]);
    const [avanzada, setAvanzada] = useState(false);
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          model={MODELO}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          filters={FILTROS.map((group) => ({
            ...group,
            options: group.options.map((one) => ({ ...one, checked: false })),
          }))}
          favorites={FAVORITOS}
          onOpenBuilder={() => setAvanzada(true)}
          recentKey={RECIENTES}
          placeholder="buscá una factura…"
        />
        <p className="mt-3 font-mono text-micro text-muted" aria-label="lo que viaja">
          {JSON.stringify(selectionOf(criteria) ?? null)}
        </p>
        {/* The builder itself is the other stories'; here what matters is that the key opened it. */}
        {avanzada ? (
          <Dialog
            open
            width="sm"
            title="Búsqueda avanzada"
            onClose={() => setAvanzada(false)}
          >
            <p className="text-meta text-muted">Acá va el constructor.</p>
          </Dialog>
        ) : null}
      </Caja>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const doc = canvasElement.ownerDocument;
    const box = canvas.getByRole("combobox", { name: "Buscar" });
    const travels = canvas.getByLabelText("lo que viaja");
    const list = () => within(canvas.getByRole("listbox", { name: "Sugerencias" }));

    // «/» from the page: the bar takes the focus and offers the fields it searches by.
    (doc.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("/");
    await expect(box).toHaveFocus();
    await expect(await canvas.findByText("Buscar por")).toBeVisible();

    // «cli» shows «ente» in grey; Tab takes «cliente» as the field.
    await userEvent.keyboard("cli");
    const completion = canvasElement.querySelector('[data-ui="search.completion"]');
    await expect(completion).toHaveTextContent("ente");
    await userEvent.keyboard("{Tab}");
    await expect(box).toHaveFocus();
    await expect(box).toHaveValue("");
    // The comparison (the first one offered), then the value.
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("andes{Enter}");
    await waitFor(() => expect(travels).toHaveTextContent('"value":"andes"'));
    await expect(travels).toHaveTextContent('"field":"customer_name"');

    // ← marks the last chip, ← again the first; Enter edits its value in place.
    await userEvent.keyboard("{ArrowLeft}");
    const marked = () => canvasElement.querySelector("[data-marked]");
    await expect(marked()).toHaveTextContent("andes");
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    const valor = await canvas.findByRole("textbox", { name: "Cambiar el valor de total" });
    await expect(valor).toHaveFocus();
    await userEvent.keyboard("2500{Enter}");
    await waitFor(() => expect(travels).toHaveTextContent('"value":"2500"'));
    await expect(travels).toHaveTextContent('"operator":"<="');
    await waitFor(() => expect(box).toHaveFocus());

    // Backspace marks first and removes second; «Deshacer» (and Ctrl+Z) bring it back.
    await userEvent.keyboard("{Backspace}");
    await expect(marked()).toHaveTextContent("andes");
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(travels).not.toHaveTextContent("andes"));
    await expect(canvas.getByRole("button", { name: "Deshacer" })).toBeVisible();
    await userEvent.keyboard("{Control>}z{/Control}");
    await waitFor(() => expect(travels).toHaveTextContent("andes"));

    // The comparison is a word that opens into the field's own: «como mucho» → «al menos».
    await userEvent.click(
      canvas.getByRole("button", { name: /comparar total de otra manera/ }),
    );
    await userEvent.click(
      await within(doc.body).findByRole("menuitemradio", { name: /al menos/ }),
    );
    await waitFor(() => expect(travels).toHaveTextContent('"operator":">="'));

    // Alt+↓: the panel, its first option focused; ↓ moves, → jumps column, Escape gives back.
    await userEvent.click(box);
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    const panel = await within(doc.body).findByRole("button", { name: /sólo borradores/ });
    await waitFor(() => expect(panel).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      within(doc.body).getByRole("button", { name: /sólo publicadas/ }),
    ).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    /* → keeps the height: the second filter goes to the second favourite. */
    await expect(doc.activeElement?.textContent).toMatch(/por cobrar de Carla/);
    await userEvent.keyboard("{Escape}");
    await expect(
      canvas.getByRole("button", { name: /Filtrar, agrupar y favoritos/ }),
    ).toHaveFocus();

    // What was searched comes back the next time the bar is entered — once it is not set.
    await userEvent.click(
      canvas.getByRole("button", { name: "Quitar el filtro cliente es andes" }),
    );
    await waitFor(() => expect(travels).not.toHaveTextContent("andes"));
    (doc.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("/");
    await expect(await canvas.findByText("Recientes")).toBeVisible();
    await expect(list().getByRole("option", { name: /cliente es andes/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(travels).toHaveTextContent('"value":"andes"'));

    // Mod+Enter: the advanced search, from the bar.
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    const dialog = await within(doc.body).findByRole("dialog", { name: "Búsqueda avanzada" });
    /* It arrives with its entrance; then it is closed, so the next story starts clean. */
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(doc.body).queryByRole("dialog")).toBeNull());
  },
};

/**
 * EL GRUPO ABIERTO SIGUE SIENDO EL MISMO. `#or` abre un grupo y lo que se escribe cae adentro —
 * también si mientras tanto se quita una pieza de antes, que corre de lugar a todas las de
 * después. Y si la lista cambia desde afuera (un favorito, un enlace), lo que se escribe cae al
 * final: no se pierde en un grupo que ya no está.
 */
export const ElGrupoAbiertoNoSePierde: Story = {
  name: "El grupo abierto no se pierde",
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: function Render() {
    const total = queryField(MODELO, "amount_total", "es")!;
    const [criteria, setCriteria] = useState<SearchCriteria[]>(() => [
      conditionCriteria(total, "<=", "1000"),
    ]);
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          model={MODELO}
          criteria={criteria}
          onCriteriaChange={setCriteria}
        />
        <button
          type="button"
          className="mt-3 text-meta text-primary"
          onClick={() => setCriteria([conditionCriteria(total, ">=", "5000")])}
        >
          Sólo las grandes
        </button>
        <p className="mt-3 font-mono text-micro text-muted" aria-label="lo que viaja">
          {JSON.stringify(selectionOf(criteria) ?? null)}
        </p>
      </Caja>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("combobox", { name: "Buscar" });
    const travels = () =>
      JSON.parse(canvas.getByLabelText("lo que viaja").textContent ?? "null") as unknown;
    const values = (node: unknown): unknown =>
      Array.isArray(node)
        ? node.map(values)
        : typeof node === "object" && node !== null && "any" in node
          ? { any: values(node.any) }
          : typeof node === "object" && node !== null && "all" in node
            ? { all: values(node.all) }
            : (node as { value: unknown }).value;

    await userEvent.click(box);
    await userEvent.keyboard("#or{Enter}");
    await userEvent.keyboard("andes{Enter}");
    await userEvent.keyboard("sur{Enter}");
    await waitFor(() =>
      expect(values(travels())).toEqual({ all: ["1000", { any: ["andes", "sur"] }] }),
    );

    // The piece before the group goes; what is written next still lands inside it.
    await userEvent.click(canvas.getAllByRole("button", { name: /^Quitar/ })[0]!);
    await userEvent.click(box);
    await userEvent.keyboard("norte{Enter}");
    await waitFor(() =>
      expect(values(travels())).toEqual({ any: ["andes", "sur", "norte"] }),
    );

    // The list changes from outside: what is written next is not lost with the group.
    await userEvent.click(canvas.getByRole("button", { name: "Sólo las grandes" }));
    await userEvent.click(box);
    await userEvent.keyboard("oeste{Enter}");
    await waitFor(() => expect(values(travels())).toEqual({ all: ["5000", "oeste"] }));
  },
};

/**
 * La búsqueda literal: lo que un texto suelto quiere decir. Con `literal`, la barra ofrece
 * «Buscar «andina»» — el conjunto entero buscado como lo busca el servidor (número y cliente a
 * la vez, el `LiteralSearch` de sincpro_framework), no un campo a la vez — y es lo que Enter
 * toma. Si el modelo lee lo escrito como pregunta suya («<= 1000», «pagada», «número»), eso va
 * primero y la literal queda al final.
 */
export const BusquedaLiteral: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          model={MODELO}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          literal={(text) => ({
            any: [
              { field: "name", operator: "like", value: `%${text}%` },
              { field: "customer_name", operator: "like", value: `%${text}%` },
            ],
          })}
          placeholder="buscá, o preguntá…"
        />
        <p className="mt-3 font-mono text-micro text-muted" aria-label="lo que viaja">
          {JSON.stringify(selectionOf(criteria) ?? null)}
        </p>
      </Caja>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("combobox", { name: "Buscar" });
    // Plain text: the literal search is offered first, and Enter takes it.
    await userEvent.type(box, "andina");
    /* The suggestions are the input's listbox, and the active one is the option it points at
       — what a screen reader announces while the arrows move (ARIA combobox). */
    await expect(box).toHaveAttribute("aria-expanded", "true");
    const options = within(canvas.getByRole("listbox", { name: "Sugerencias" })).getAllByRole(
      "option",
    );
    await expect(options[0]).toHaveTextContent(/Buscar.*andina/);
    await expect(box).toHaveAttribute("aria-activedescendant", options[0]!.id);
    await userEvent.keyboard("{ArrowDown}");
    await expect(box).toHaveAttribute("aria-activedescendant", options[1]!.id);
    await expect(options[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByText(/Buscar «andina»/)).toBeVisible();
    // A chip is set and the placeholder is gone: the input is still named.
    await expect(canvas.getByRole("combobox", { name: "Buscar" })).toHaveAttribute(
      "placeholder",
      "",
    );
    const sent = canvas.getByLabelText("lo que viaja");
    await expect(sent).toHaveTextContent('"any"');
    await expect(sent).toHaveTextContent('"customer_name"');
    // A question the model reads goes first: Enter takes it, not the literal search.
    await userEvent.type(box, "<= 1000");
    await userEvent.keyboard("{Enter}");
    await expect(sent).toHaveTextContent('"operator":"<="');
  },
};

/**
 * La lista se abre debajo de un mouse que alguien dejó cerca de la barra. El navegador dice que el
 * puntero ENTRÓ en la fila que le quedó debajo, aunque nadie lo movió: no es elegirla. Enter toma la
 * primera, lo mismo en una máquina rápida que en una lenta. Moverlo sobre una fila sí la marca.
 */
export const UnPunteroQuietoNoElige: Story = {
  args: BusquedaLiteral.args!,
  render: BusquedaLiteral.render!,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("combobox", { name: "Buscar" });
    const travels = canvas.getByLabelText("lo que viaja");
    const offered = () => canvas.getAllByRole("option");

    await userEvent.type(box, "andes");
    // What the browser says when the list opens under a mouse nobody moved.
    await fireEvent.mouseOver(offered()[1]!);
    await expect(offered()[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(travels).toHaveTextContent('"any"'));

    await userEvent.type(box, "sur");
    await fireEvent.mouseMove(offered()[1]!);
    await waitFor(() => expect(offered()[1]).toHaveAttribute("aria-selected", "true"));
  },
};
/* ================================================================== *
 *  LO QUE SI NO SE ABRE, NO SE VE.
 *
 *  El panel y el constructor viven detrás de un clic. Estas dos historias
 *  los dejan en la página: el panel ya abierto, el constructor ya dibujado.
 * ================================================================== */

/** El panel de filtros y agrupado, abierto. «mostrar sólo» cae en la columna
 *  del texto, no en la de la marca, y «agrupar por» arranca a la misma altura. */
export const PanelAbierto: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const box = useRef<HTMLDivElement>(null);
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    const grouping = useGroupingControl({
      levels: [{ field: "state" }],
      onLevelsChange: (levels) =>
        setCriteria((current) => withLevels(current, levels, nombreDelNivel)),
    });

    useEffect(() => {
      const button = box.current?.querySelector<HTMLButtonElement>("button[aria-expanded]");
      if (button?.getAttribute("aria-expanded") === "false") button.click();
    }, []);

    return (
      <div ref={box} className="min-h-96 rounded-box border border-line bg-surface p-4">
        <SearchBar
          facets={FACETAS}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          placeholder="buscar una factura…"
          filters={[
            {
              label: "mostrar sólo",
              options: [
                { id: "draft", label: "borradores", hint: "todavía no se enviaron al SIN" },
                { id: "posted", label: "publicadas", hint: "emitidas, esperando el pago" },
                { id: "overdue", label: "vencidas", hint: "pasó la fecha y no se pagaron" },
              ],
            },
          ]}
          grouping={<GroupingLevels fields={AGRUPABLES} control={grouping} />}
          onFilterSelect={() => {}}
        />
      </div>
    );
  },
};

/** El constructor, en la página. Las secciones son cortes (palabra y línea),
 *  los controles miden como la barra, y el JSON está al lado. */
export const ElConstructor: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => (
    <div className="max-w-3xl rounded-box border border-line bg-surface">
      <CriteriaBuilder
        model={MODELO}
        initial={{
          selection: { field: "state", operator: "=", value: "publicada" },
        }}
        onApply={() => {}}
        onCancel={() => {}}
      />
    </div>
  ),
};

/** **Ordenar y agrupar, buscando el campo.** Con cien campos, «+ ordenar por…» y «+ agrupar
 *  por…» se buscan como el campo de un filtro: por su nombre legible, con su tipo al lado, y la
 *  lista se cierra al elegir — o al tocar afuera. Lo elegido se lee «total», no `amount_total`. */
export const OrdenarYAgruparBuscando: Story = {
  args: ElConstructor.args,
  render: ElConstructor.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    await userEvent.click(canvas.getByRole("button", { name: "ordenar por…" }));
    await waitFor(() =>
      expect(page.getByRole("searchbox", { name: "Buscar un campo" })).toHaveFocus(),
    );
    await userEvent.keyboard("tot");
    await expect(page.queryByRole("option", { name: "fecha" })).toBeNull();
    await userEvent.click(await page.findByRole("option", { name: "total" }));
    await waitFor(() =>
      expect(page.queryByRole("searchbox", { name: "Buscar un campo" })).toBeNull(),
    );
    await expect(canvas.getByRole("button", { name: /^total/ })).toBeInTheDocument();
    /* Otra vez: el buscador vuelve a tener el foco al abrirse — no sólo la primera. */
    await userEvent.click(canvas.getByRole("button", { name: "ordenar por…" }));
    await waitFor(() =>
      expect(page.getByRole("searchbox", { name: "Buscar un campo" })).toHaveFocus(),
    );
    await userEvent.keyboard("fec");
    await userEvent.click(await page.findByRole("option", { name: "fecha" }));
    await expect(canvas.getByRole("button", { name: /^fecha/ })).toBeInTheDocument();
    /* Agrupar: la lista abierta y una que se abre después nunca quedan una sobre la otra. */
    await userEvent.click(canvas.getByRole("button", { name: "agrupar por…" }));
    await userEvent.click(await page.findByRole("option", { name: "estado" }));
    await waitFor(() =>
      expect(page.queryAllByRole("searchbox", { name: "Buscar un campo" })).toHaveLength(0),
    );
    await expect(canvas.getByRole("button", { name: /^estado/ })).toBeInTheDocument();
  },
};

/** El agrupado que el constructor manda, en la forma de @sincpro/criteria 2.0: `group_by`,
 *  `measures` con `{function, field}`, `where_measures`. Es lo único que el `Grouping`
 *  estricto de sincpro_framework acepta; `{by, totals, having}` lo rechazaba entero. */
const AGRUPADO_DE_CRITERIA: BuiltGrouping = {
  group_by: [{ field: "invoice_date", grain: "month" }, { field: "state" }],
  measures: { total: { function: "sum", field: "amount_total" } },
  where_measures: { field: "count", operator: ">", value: "10" },
  order: [{ field: "total", descending: true }],
};

/** Lo que el constructor APLICA: el agrupado leído del `initial` vuelve a salir tal cual,
 *  con las claves de criteria y ninguna más, aunque se haya tocado otra sección. */
export const ElConstructorAgrupa: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [aplicada, setAplicada] = useState<unknown>(undefined);
    return (
      <div className="flex max-w-3xl flex-col gap-3">
        <div className="rounded-box border border-line bg-surface">
          <CriteriaBuilder
            model={MODELO}
            initial={{ grouping: AGRUPADO_DE_CRITERIA }}
            onApply={setAplicada}
          />
        </div>
        <section aria-label="Lo que se aplicó" className="font-mono text-micro text-muted">
          {aplicada === undefined ? "" : JSON.stringify(aplicada)}
        </section>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* Tocar otra sección —elegir qué campos vuelven— rearma la criteria entera desde los
       controles: el agrupado que sale es el que el constructor escribe, no el texto de
       entrada devuelto tal cual. */
    /* The chip reads the model's label; what it writes is the field's name. */
    await userEvent.click(canvas.getByRole("button", { name: "número" }));
    await userEvent.click(canvas.getByRole("button", { name: "Aplicar" }));
    const aplicada = canvas.getByRole("region", { name: "Lo que se aplicó" });
    await waitFor(() =>
      expect(JSON.parse(aplicada.textContent || "null")).toEqual({
        grouping: AGRUPADO_DE_CRITERIA,
        specification: { name: {} },
      }),
    );
  },
};

/**
 * **Dentro de un diálogo, Escape cierra la capa de más arriba.** El panel de filtros y
 * agrupado es una capa de React Aria, la misma pila en la que están la lista de un `Select` o
 * de un `Picker`: Escape —con el foco en el panel o en el campo— y un clic afuera del panel
 * cierran el panel y dejan el diálogo abierto, con el foco de vuelta en el botón del panel.
 * Recién el siguiente Escape cierra el diálogo. Antes la misma tecla cerraba los dos, y quien
 * quería guardar el panel perdía el selector.
 */
export const EnUnDialogo: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  play: async () => {
    const page = within(document.body);
    const dialog = await page.findByRole("dialog", { name: "Elegir un cliente" });
    const tools = within(dialog).getByRole("button", {
      name: /Filtrar, agrupar y favoritos/,
    });

    /* Escape con el foco en el panel: se va el panel, queda el diálogo. */
    await userEvent.click(tools);
    /* A filter applied from the panel: the focus stays on it, inside the panel. */
    const panel = within(document.getElementById(tools.getAttribute("aria-controls")!)!);
    const option = panel.getByRole("button", { name: /borradores/ });
    await userEvent.click(option);
    await expect(option).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(tools).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog", { name: "Elegir un cliente" })).toBeVisible();
    await expect(tools).toHaveFocus();

    /* Escape con el foco en el campo y el panel abierto: lo mismo. */
    await userEvent.click(tools);
    await userEvent.click(within(dialog).getByRole("combobox"));
    await userEvent.keyboard("{Escape}");
    await expect(tools).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog", { name: "Elegir un cliente" })).toBeVisible();

    /* Un clic afuera del panel pero adentro del diálogo: se va el panel, queda el diálogo. */
    await userEvent.click(tools);
    await userEvent.click(within(dialog).getByText(/Elegí a quién facturar/));
    await expect(tools).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog", { name: "Elegir un cliente" })).toBeVisible();

    /* Con el panel cerrado, Escape es del diálogo. */
    await userEvent.click(tools);
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    /* It leaves with its exit transition. */
    await waitFor(() =>
      expect(page.queryByRole("dialog", { name: "Elegir un cliente" })).toBeNull(),
    );
  },
  render: function Render() {
    const [abierto, setAbierto] = useState(true);
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    return (
      <div className="min-h-96 p-4">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="rounded-control border border-line-strong px-3 py-1 text-meta"
        >
          Abrir el selector
        </button>
        <Dialog
          open={abierto}
          width="lg"
          title="Elegir un cliente"
          subtitle="Elegí a quién facturar."
          onClose={() => setAbierto(false)}
        >
          <div className="min-h-80">
            <SearchBar
              facets={FACETAS}
              criteria={criteria}
              onCriteriaChange={setCriteria}
              placeholder="buscar un cliente…"
              filters={[
                {
                  label: "mostrar sólo",
                  options: [
                    { id: "draft", label: "borradores" },
                    { id: "posted", label: "publicadas" },
                  ],
                },
              ]}
              onFilterSelect={(id) =>
                setCriteria((current) =>
                  toggleNamed(current, {
                    id,
                    label: id === "draft" ? "borradores" : "publicadas",
                  }),
                )
              }
            />
          </div>
        </Dialog>
      </div>
    );
  },
};

/* ================================================================== *
 *  LOS REGISTROS DE UNA RELACIÓN — como el «Buscar Contacto: …» de Odoo.
 * ================================================================== */

/**
 * **Escribí `andina` y desplegá «Cliente» (▸, o →).** La relación se despliega en los
 * CLIENTES que coinciden, buscados por la aplicación (`searchRecords`) mientras escribís.
 * Elegir uno filtra por ESE registro: viaja su clave (`customer_id`), se lee su nombre.
 *
 * - Un segundo cliente cae en la MISMA ficha: «Cliente: A o B», y viaja como `in`.
 * - «Etiquetas» es un many2many: no tiene columna que compare un texto, así que se pregunta
 *   sólo por sus registros.
 * - «Estado» es un enum: se despliega en sus palabras («Pagada»), y `pagada` escrita entera se
 *   ofrece directo.
 * - `#cliente` va derecho a los registros del cliente.
 * - «Buscar más…» al pie de los registros abre la lista entera en otro contexto —con SU barra,
 *   que también despliega relaciones (los clientes, por «País»)— y lo que se tilda cae en la ficha.
 * - Abajo de todo, «Búsqueda avanzada…» abre el constructor, que elige registros igual.
 *
 * El modelo es el que publica sincpro_framework: un many2one se identifica por su clave
 * foránea, no por un nombre. Antes, «cliente es andina» comparaba un nombre contra esa clave.
 */
export const RegistrosDeUnaRelacion: Story = {
  name: "Registros de una relación",
  args: { facets: [], criteria: [], onCriteriaChange: () => {} },
  render: function Render() {
    const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
    const [building, setBuilding] = useState(false);
    const [browsing, setBrowsing] = useState<RecordBrowse | null>(null);
    const travels = selectionOf(criteria);
    return (
      <SearchProvider searchRecords={searchInvoiceRecords} loadModel={loadInvoiceModel}>
        <Caja>
          <SearchBar
            facets={[]}
            model={INVOICE_SEARCH_MODEL}
            criteria={criteria}
            onCriteriaChange={setCriteria}
            onOpenBuilder={() => setBuilding(true)}
            browseRecords={setBrowsing}
            placeholder="buscá un cliente, un vendedor, una etiqueta…"
          />
          {browsing === null ? null : (
            <Dialog
              open
              width="lg"
              title={browsing.label}
              subtitle="Tildá los que quieras agregar."
              onClose={() => setBrowsing(null)}
            >
              <RecordChooser
                relation={browsing.relation}
                text={browsing.text}
                many={browsing.many}
                chosen={browsing.chosen}
                onChoose={(records) => {
                  browsing.choose(records);
                  setBrowsing(null);
                }}
              />
            </Dialog>
          )}
          <p className="mt-3 font-mono text-micro text-muted" aria-label="lo que viaja">
            {JSON.stringify(travels ?? null)}
          </p>
          {building ? (
            <Dialog
              open
              width="lg"
              title="Búsqueda avanzada"
              onClose={() => setBuilding(false)}
            >
              <FilterBuilder
                model={INVOICE_SEARCH_MODEL}
                initial={travels}
                onApply={(selection, said) => {
                  setCriteria(
                    selection === undefined ? [] : [filterCriteria(selection, said ?? "")],
                  );
                  setBuilding(false);
                }}
                onCancel={() => setBuilding(false)}
              />
            </Dialog>
          ) : null}
        </Caja>
      </SearchProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("combobox", { name: "Buscar" });
    const travels = canvas.getByLabelText("lo que viaja");

    // The relation unfolds into the records that match, and one is chosen with the pointer.
    await userEvent.type(box, "andina");
    const list = () => within(canvas.getByRole("listbox", { name: "Sugerencias" }));
    await userEvent.click(list().getByRole("option", { name: /^Cliente/ }));
    await userEvent.click(
      await list().findByRole("option", { name: /Distribuidora Andina/ }),
    );
    await expect(
      await canvas.findByTitle("Cliente: Distribuidora Andina S.R.L."),
    ).toBeVisible();
    await expect(travels).toHaveTextContent(
      '"field":"customer_id","operator":"=","value":"1028457021"',
    );

    // A second one, with the keys: ↓ to the relation, → to open it, ↓ to the record, Enter.
    await userEvent.type(box, "progreso");
    await waitFor(() =>
      expect(list().getByRole("option", { name: /^Cliente/ })).toBeVisible(),
    );
    while (
      !list()
        .getByRole("option", { name: /^Cliente/ })
        .getAttribute("aria-selected")
        ?.includes("true")
    ) {
      await userEvent.keyboard("{ArrowDown}");
    }
    await userEvent.keyboard("{ArrowRight}");
    await list().findByRole("option", { name: /Ferretería El Progreso/ });
    await userEvent.keyboard("{ArrowDown}{Enter}");
    // The same chip, now with both: what travels is `in`.
    await expect(
      await canvas.findByTitle(
        /Cliente: Distribuidora Andina S\.R\.L\. o Ferretería El Progreso/,
      ),
    ).toBeVisible();
    await expect(travels).toHaveTextContent('"operator":"in"');

    // An enum's word written whole is offered right away, and what travels is its value.
    await userEvent.type(box, "pagada");
    await userEvent.keyboard("{Enter}");
    // The chip, by its whole sentence (a folded «+N» says it too).
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-ui="search.chip"][title="Estado: Pagada"]'),
      ).toBeVisible(),
    );
    await expect(travels).toHaveTextContent('"field":"state","operator":"=","value":"paid"');
  },
};

/**
 * **Una lista que ya abre filtrada** —«mis facturas», el cliente de la ficha de la que se vino,
 * un enlace que trae «Estado: Vencida»—. La aplicación pone las MISMAS fichas que pone la barra,
 * con las mismas piezas, así que se leen, se abren en el constructor y se sacan igual:
 *
 * ```ts
 * const cliente = queryField(model, "customer", locale)!;
 * const estado = queryField(model, "state", locale)!;
 * const [criteria, setCriteria] = useState(() => [
 *   valuesCriteria(cliente, [{ id: "4587123018", name: "Ferretería El Progreso" }]),
 *   valuesCriteria(estado, [{ id: "posted", name: "Publicada" }, { id: "overdue", name: "Vencida" }]),
 *   conditionCriteria(queryField(model, "number", locale)!, "like", "FAC/2026"),
 * ]);
 * ```
 *
 * Elegir otro cliente en la barra cae en la ficha del cliente: es la misma.
 */
export const BusquedasPorDefecto: Story = {
  name: "Búsquedas por defecto",
  args: { facets: [], criteria: [], onCriteriaChange: () => {} },
  render: function Render() {
    const [criteria, setCriteria] = useState<SearchCriteria[]>(() => {
      const cliente = queryField(INVOICE_SEARCH_MODEL, "customer", "es")!;
      const estado = queryField(INVOICE_SEARCH_MODEL, "state", "es")!;
      const numero = queryField(INVOICE_SEARCH_MODEL, "number", "es")!;
      return [
        valuesCriteria(cliente, [{ id: "4587123018", name: "Ferretería El Progreso" }]),
        valuesCriteria(estado, [
          { id: "posted", name: "Publicada" },
          { id: "overdue", name: "Vencida" },
        ]),
        conditionCriteria(numero, "like", "FAC/2026"),
      ];
    });
    return (
      <Caja>
        <SearchBar
          facets={[]}
          model={INVOICE_SEARCH_MODEL}
          criteria={criteria}
          onCriteriaChange={setCriteria}
          searchRecords={searchInvoiceRecords}
        />
        <p className="mt-3 font-mono text-micro text-muted" aria-label="lo que viaja">
          {JSON.stringify(selectionOf(criteria) ?? null)}
        </p>
      </Caja>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTitle("Cliente: Ferretería El Progreso")).toBeVisible();
    await expect(canvas.getByTitle("Estado: Publicada o Vencida")).toBeVisible();
    await expect(canvas.getByLabelText("lo que viaja")).toHaveTextContent(
      '"field":"state","operator":"in","value":["posted","overdue"]',
    );
  },
};

/* ── Que los filtros se encuentren ─────────────────────────────────────────── */

const DE_TODOS_LOS_DIAS = [
  {
    id: "mias",
    label: "Mis facturas",
    selection: { field: "user_id", operator: "=", value: "yo" },
  },
  { id: "vencidas", label: "Vencidas", selection: ESTADO("vencida") },
  { id: "borrador", label: "Borradores", selection: ESTADO("borrador") },
  { id: "grandes", label: "Más de Bs. 10.000", selection: TOTAL(10000) },
];

function FiltrosVisibles() {
  const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
  const filtros = [
    {
      options: DE_TODOS_LOS_DIAS.map((one, i) => ({
        id: one.id,
        label: one.label,
        checked: hasNamed(criteria, one.id),
        /* The first three are the ones people use every day: under the bar. */
        quick: i < 3,
      })),
    },
  ];
  return (
    <Caja>
      <SearchBar
        facets={[
          { id: "customer", label: "Cliente" },
          { id: "number", label: "Número" },
          { id: "state", label: "Estado" },
          { id: "salesperson", label: "Vendedor" },
        ]}
        criteria={criteria}
        onCriteriaChange={setCriteria}
        filters={filtros}
        onFilterSelect={(id) => {
          const uno = DE_TODOS_LOS_DIAS.find((each) => each.id === id);
          if (uno !== undefined) setCriteria(toggleNamed(criteria, uno, { or: "o" }));
        }}
      />
    </Caja>
  );
}

/**
 * **Filtros a la vista.** Pocos abrían el panel de filtros: el botón era un ícono. Ahora dice
 * «Filtrar» cuando la barra tiene lugar, la barra vacía dice por qué campos busca («Buscar
 * por cliente, número o estado…») y muestra la tecla `/`, y los filtros de todos los días
 * —los marcados `quick`— quedan bajo la barra como píldoras: un toque los pone y otro los
 * saca, y la ficha aparece en la barra como si se hubieran elegido en el panel.
 */
export const FiltrosALaVista: Story = {
  name: "Filtros a la vista",
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => <FiltrosVisibles />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByPlaceholderText("Buscar por cliente, número o estado…"),
    ).toBeInTheDocument();
    await expect(canvas.getByText("Filtrar")).toBeVisible();
    const rapidos = canvas.getByRole("group", { name: "Filtros rápidos" });
    const vencidas = within(rapidos).getByRole("button", { name: "Vencidas" });
    await expect(vencidas).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(vencidas);
    await expect(vencidas).toHaveAttribute("aria-pressed", "true");
    await expect(
      canvas.getByRole("button", { name: "Filtrar, agrupar y favoritos, 1 puesto" }),
    ).toBeVisible();
    await userEvent.click(vencidas);
    await expect(vencidas).toHaveAttribute("aria-pressed", "false");
    await expect(
      within(rapidos).queryByRole("button", { name: "Más de Bs. 10.000" }),
    ).toBeNull();
  },
};

/** Tocar el panel donde no hay un botón —el título de una columna— lo deja con el foco, y Escape lo
 *  cierra. En Safari es cualquier parte: un botón que se toca no se queda con el foco. */
export const EscapeCierraElPanelTocado: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => (
    <Caja>
      <SearchBar
        facets={FACETAS}
        criteria={[]}
        onCriteriaChange={() => {}}
        favorites={FAVORITOS}
        onFavoriteSelect={() => {}}
      />
    </Caja>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const cortes = canvas.getByRole("button", { name: /filtrar, agrupar y favoritos/i });
    await userEvent.click(cortes);
    await userEvent.click(await page.findByText("Favoritos"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(cortes).toHaveAttribute("aria-expanded", "false"));
    await expect(cortes).toHaveFocus();
  },
};

/** Elegir un favorito cierra el panel: si no, tapa la ventana que abre «Guardar la búsqueda…». */
export const UnFavoritoCierraElPanel: Story = {
  args: { facets: FACETAS, criteria: [], onCriteriaChange: () => {} },
  render: () => {
    const [guardando, setGuardando] = useState(false);
    return (
      <Caja>
        <SearchBar
          facets={FACETAS}
          criteria={[]}
          onCriteriaChange={() => {}}
          favorites={FAVORITOS}
          onFavoriteSelect={(id) => setGuardando(id === "nuevo")}
        />
        {guardando ? (
          <Dialog
            open
            width="sm"
            title="Guardar la búsqueda"
            onClose={() => setGuardando(false)}
          >
            <p className="text-meta text-muted">Acá va su nombre.</p>
          </Dialog>
        ) : null}
      </Caja>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const cortes = canvas.getByRole("button", { name: /filtrar, agrupar y favoritos/i });
    await userEvent.click(cortes);
    await userEvent.click(await page.findByText("Guardar la búsqueda actual…"));
    await expect(
      await page.findByRole("dialog", { name: "Guardar la búsqueda" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(page.queryByText("vencidas grandes")).toBeNull());
    // Closed, the focus is back where it was opened from.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(cortes).toHaveFocus());
  },
};
