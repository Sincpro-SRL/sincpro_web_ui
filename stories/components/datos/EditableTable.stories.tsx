import {
  Button,
  ComboBox,
  DatePicker,
  DateValue,
  EditableTable,
  type EditCellState,
  type EditColumn,
  goToRow,
  NumberInput,
  Picker,
  revealField,
  Select,
  StatusDot,
  Switch,
  Tag,
  Tags,
  TagsField,
  TextArea,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Profiler, useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CUSTOMER_OPTIONS, PRODUCT_NAMES, SALESPERSON_OPTIONS } from "../../support/erp";
import { INVOICE_LABELS } from "../../support/erp-tags";

interface Linea {
  id: string;
  producto: string;
  unidad: string;
  entrega: string;
  cantidad: number | null;
  descuento: number | null;
  urgente: boolean;
}

/** The unit comes from the product, not from the line: it is read, never typed. */
const UNIDAD: Record<string, string> = {
  "Implementación Odoo — módulo de ventas": "proyecto",
  "Soporte mensual (plan estándar)": "mes",
  "Licencia de usuario adicional": "usuario",
  "Capacitación presencial (por hora)": "hora",
  "Consultoría ISO 9001 — diagnóstico": "proyecto",
  "Desarrollo a medida (por hora)": "hora",
};

const PRODUCTOS = PRODUCT_NAMES.map((name) => ({ value: name, label: name }));

const ENTREGAS = [
  { value: "inmediata", label: "despacho inmediato" },
  { value: "programada", label: "entrega programada" },
  { value: "contra_pedido", label: "contra pedido" },
  { value: "sin_stock", label: "sin stock" },
];

const TONO_ENTREGA: Record<string, "good" | "info" | "warn" | "bad"> = {
  inmediata: "good",
  programada: "info",
  contra_pedido: "warn",
  sin_stock: "bad",
};

const linea = (
  id: string,
  producto: string,
  entrega: string,
  cantidad: number | null,
  descuento: number | null,
  urgente = false,
): Linea => ({
  id,
  producto,
  unidad: UNIDAD[producto] ?? "unidad",
  entrega,
  cantidad,
  descuento,
  urgente,
});

const INICIAL: Linea[] = [
  linea("1", "Implementación Odoo — módulo de ventas", "programada", 1, null),
  linea("2", "Licencia de usuario adicional", "inmediata", 12, 10, true),
  linea("3", "Capacitación presencial (por hora)", "contra_pedido", 16, 5),
  linea("4", "Soporte mensual (plan estándar)", "inmediata", 12, null),
];

const meta: Meta<typeof EditableTable> = {
  title: "3 · Componentes/Datos/Tabla editable",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Las líneas de un documento: las de un pedido de venta, las de un asiento contable. Se edita la FILA y no la celda — una línea es una unidad, y confirmarla de a pedazos deja estados que no existen.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof EditableTable>;

const nombreEntrega = (l: Linea) =>
  ENTREGAS.find((one) => one.value === l.entrega)?.label ?? l.entrega;

const vacio = <span className="text-line-strong">·</span>;

/**
 * **Tocá una fila.** Se pone en edición entera; el resto siguen en lectura.
 * `Escape` cancela —la fila vuelve a lo que decía—, `Enter` o tocar afuera
 * confirma. El tabulador recorre la fila sin cerrarla, que es como se carga de
 * verdad.
 *
 * **Con el teclado:** las filas son UNA parada del tabulador. Las flechas
 * recorren las líneas, `Enter` o `F2` abren la que tenés enfocada con el foco en
 * su primer control, y `Enter` o `Escape` la cierran devolviéndote a la fila,
 * para seguir con la flecha desde ahí.
 *
 * La papelera está escondida hasta que la fila esté señalada: una prendida en
 * cada una de veinte líneas es veinte veces la invitación a borrar sin querer.
 */
export const Lineas: Story = {
  render: () => {
    const [lines, setLineas] = useState<Linea[]>(INICIAL);
    const [siguiente, setSiguiente] = useState(5);

    const COLUMNS: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        width: 300,
        render: (l) => <span className="text-ink">{l.producto || "—"}</span>,
        edit: (l, set) => (
          <Select
            aria-label="Producto"
            value={l.producto}
            options={PRODUCTOS}
            onChange={(v) => set({ ...l, producto: v, unidad: UNIDAD[v] ?? "unidad" })}
          />
        ),
      },
      {
        id: "unidad",
        header: "unidad",
        width: 110,
        /* Sin `edit`: la unidad sale del producto. Una columna de sólo lectura
           dentro de una fila editable es perfectamente normal. */
        render: (l) => <span className="text-muted">{l.unidad}</span>,
      },
      {
        id: "entrega",
        header: "entrega",
        width: 210,
        render: (l) => (
          <StatusDot tone={TONO_ENTREGA[l.entrega] ?? "neutral"} label={nombreEntrega(l)} />
        ),
        edit: (l, set) => (
          <Select
            aria-label="Entrega"
            value={l.entrega}
            options={ENTREGAS}
            onChange={(v) => set({ ...l, entrega: v })}
          />
        ),
      },
      {
        id: "cantidad",
        header: "cantidad",
        width: 120,
        numeric: true,
        render: (l) => (l.cantidad === null ? vacio : l.cantidad.toLocaleString("es-BO")),
        edit: (l, set) => (
          <NumberInput
            aria-label="Cantidad"
            value={l.cantidad}
            step={1}
            onChange={(v) => set({ ...l, cantidad: v })}
          />
        ),
      },
      {
        id: "descuento",
        header: "descuento %",
        width: 130,
        numeric: true,
        render: (l) => (l.descuento === null ? vacio : `${l.descuento} %`),
        edit: (l, set) => (
          <NumberInput
            aria-label="Descuento %"
            value={l.descuento}
            step={0.5}
            onChange={(v) => set({ ...l, descuento: v })}
          />
        ),
      },
      {
        id: "urgente",
        header: "urgente",
        width: 130,
        render: (l) => (l.urgente ? <Tag tone="warn">sí</Tag> : vacio),
        edit: (l, set) => (
          <Switch checked={l.urgente} onChange={(v) => set({ ...l, urgente: v })}>
            urgente
          </Switch>
        ),
      },
    ];

    const unidades = lines.reduce((a, l) => a + (l.cantidad ?? 0), 0);
    const conDescuento = lines.filter((l) => l.descuento !== null && l.descuento > 0).length;

    return (
      <div className="flex flex-col gap-4 bg-ground p-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-title font-semibold text-ink">Líneas del pedido S00142</h1>
          <p className="max-w-prose text-body text-muted">
            Qué se vende en este pedido. La unidad sale del producto y no se edita; el
            producto, cómo se entrega, la cantidad y el descuento, sí.
          </p>
        </header>

        <div className="max-w-[68rem] overflow-clip rounded-box border border-line bg-surface">
          <EditableTable
            rows={lines}
            columns={COLUMNS}
            getRowId={(l) => l.id}
            onChange={(id, next) =>
              setLineas((prev) => prev.map((l) => (l.id === id ? next : l)))
            }
            onRemove={(id) => setLineas((prev) => prev.filter((l) => l.id !== id))}
            onAdd={() => {
              const id = String(siguiente);
              setLineas((prev) => [...prev, linea(id, "", "inmediata", 1, null)]);
              setSiguiente((n) => n + 1);
              return id;
            }}
            onDiscard={(id) => setLineas((prev) => prev.filter((l) => l.id !== id))}
            addLabel="Agregar un producto"
            totals={[
              `${lines.length} líneas`,
              null,
              null,
              unidades.toLocaleString("es-BO"),
              `${conDescuento} con descuento`,
              null,
            ]}
          />
        </div>
      </div>
    );
  },
};

/** Sin `onChange` la misma tabla es de sólo lectura: las mismas columnas, el
 *  mismo pie, y ni un control a la vista. Es lo que se dibuja cuando el pedido ya
 *  se facturó. */
export const Congelada: Story = {
  render: () => {
    const COLUMNS: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        width: 300,
        render: (l) => <span className="text-ink">{l.producto}</span>,
      },
      {
        id: "unidad",
        header: "unidad",
        width: 110,
        render: (l) => <span className="text-muted">{l.unidad}</span>,
      },
      {
        id: "entrega",
        header: "entrega",
        width: 210,
        render: (l) => (
          <StatusDot tone={TONO_ENTREGA[l.entrega] ?? "neutral"} label={nombreEntrega(l)} />
        ),
      },
      {
        id: "cantidad",
        header: "cantidad",
        width: 120,
        numeric: true,
        render: (l) => (l.cantidad === null ? vacio : l.cantidad.toLocaleString("es-BO")),
      },
    ];
    return (
      <div className="bg-ground p-8">
        <div className="max-w-[56rem] overflow-clip rounded-box border border-line bg-surface">
          <EditableTable rows={INICIAL} columns={COLUMNS} getRowId={(l) => l.id} />
        </div>
      </div>
    );
  },
};

/**
 * **Agrupada.** Editar y agrupar no se estorban: la fila que se edita sigue
 * siendo una fila, y el montón sólo decide dónde cae. Tocá una fila de adentro
 * de un montón y sigue abriéndose como siempre.
 *
 * La banda **respeta la cuadrícula**: el rótulo va en la primera columna y cada
 * total bajo la suya. Un total puesto en un rincón obliga a buscar de qué
 * columna es; alineado, la cuadrícula ya lo dice.
 */
export const Agrupada: Story = {
  render: () => {
    const [lines, setLineas] = useState<Linea[]>([
      ...INICIAL,
      linea("5", "Desarrollo a medida (por hora)", "programada", 40, 7.5, true),
      linea("6", "Consultoría ISO 9001 — diagnóstico", "programada", 1, null),
    ]);

    const COLUMNS: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        width: 300,
        render: (l) => <span className="text-ink">{l.producto}</span>,
        edit: (l, set) => (
          <Select
            aria-label="Producto"
            value={l.producto}
            options={PRODUCTOS}
            onChange={(v) => set({ ...l, producto: v, unidad: UNIDAD[v] ?? "unidad" })}
          />
        ),
      },
      {
        id: "cantidad",
        header: "cantidad",
        width: 120,
        numeric: true,
        render: (l) =>
          l.cantidad === null ? <span className="text-muted">—</span> : l.cantidad,
      },
      {
        id: "descuento",
        header: "descuento %",
        width: 180,
        numeric: true,
        render: (l) =>
          l.descuento === null ? <span className="text-muted">—</span> : `${l.descuento} %`,
      },
    ];

    return (
      <div className="bg-ground p-8">
        <div className="mx-auto max-w-[52rem] rounded-box border border-line bg-surface p-4">
          <EditableTable<Linea>
            rows={lines}
            columns={COLUMNS}
            getRowId={(l) => l.id}
            onChange={(id, next) =>
              setLineas((current) => current.map((l) => (l.id === id ? next : l)))
            }
            grouping={{
              levels: [{ field: "unidad" }],
              of: (l) => `por ${l.unidad}`,
            }}
            /* El total de una columna DENTRO de un montón lo calcula quien
               compone: sumar significa cosas distintas según el dominio, y un
               descuento se promedia, no se suma. */
            groupTotal={(column, rows) => {
              if (column.id !== "descuento") return null;
              const numeros = rows
                .map((l) => l.descuento)
                .filter((one): one is number => typeof one === "number");
              if (numeros.length === 0) return null;
              const media = numeros.reduce((a, b) => a + b, 0) / numeros.length;
              return (
                <span className="text-ink">
                  medio {media.toLocaleString("es-BO", { maximumFractionDigits: 2 })} %
                </span>
              );
            }}
          />
        </div>
      </div>
    );
  },
};

/**
 * **Con alto propio.** Un pedido de reposición con muchas líneas, dentro de una
 * caja de alto fijo: las líneas scrollean adentro y el encabezado queda pegado
 * arriba de la caja, sin taparlas. Sin `height`, la misma tabla crece con sus
 * líneas y el encabezado se pega a la página, debajo de la barra de la
 * aplicación y del riel del registro — es lo que decide `useScrollBox`, igual que
 * en `Table`.
 *
 * Scrolleá la caja y abrí una línea de abajo con el teclado: `Tab` hasta la
 * tabla, flecha `Fin` para la última, `F2`.
 */
export const ConAltoPropio: Story = {
  render: () => {
    const [lines, setLineas] = useState<Linea[]>(() =>
      Array.from({ length: 24 }, (_, i) => {
        const producto = PRODUCT_NAMES[i % PRODUCT_NAMES.length] ?? "";
        const entrega = ENTREGAS[i % ENTREGAS.length]?.value ?? "inmediata";
        return linea(String(i + 1), producto, entrega, (i * 7) % 40, i % 5 === 0 ? 5 : null);
      }),
    );

    const COLUMNS: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        width: 320,
        render: (l) => <span className="text-ink">{l.producto}</span>,
        edit: (l, set) => (
          <Select
            aria-label="Producto"
            value={l.producto}
            options={PRODUCTOS}
            onChange={(v) => set({ ...l, producto: v, unidad: UNIDAD[v] ?? "unidad" })}
          />
        ),
      },
      {
        id: "entrega",
        header: "entrega",
        width: 210,
        render: (l) => (
          <StatusDot tone={TONO_ENTREGA[l.entrega] ?? "neutral"} label={nombreEntrega(l)} />
        ),
      },
      {
        id: "cantidad",
        header: "cantidad",
        width: 140,
        numeric: true,
        render: (l) => (l.cantidad === null ? vacio : l.cantidad.toLocaleString("es-BO")),
        edit: (l, set) => (
          <NumberInput
            aria-label="Cantidad"
            value={l.cantidad}
            step={1}
            onChange={(v) => set({ ...l, cantidad: v })}
          />
        ),
      },
    ];

    return (
      <div className="bg-ground p-8">
        <div className="max-w-[48rem] overflow-clip rounded-box border border-line bg-surface">
          <EditableTable
            rows={lines}
            columns={COLUMNS}
            getRowId={(l) => l.id}
            height="20rem"
            onChange={(id, next) =>
              setLineas((prev) => prev.map((l) => (l.id === id ? next : l)))
            }
          />
        </div>
      </div>
    );
  },
};

/**
 * **En el teléfono.** Debajo de `--container-handheld` (40rem) de su propia caja, cada fila
 * es una tarjeta: la primera columna arriba, una línea de detalle callada debajo y, a la
 * derecha, la cifra de la fila. Cada columna dice dónde va (`stack`) y cómo se lee en el
 * detalle (`brief`); lo que no dice nada toma el valor por defecto — la primera columna es el
 * título, la última numérica la cifra, el resto «encabezado valor» en el detalle.
 *
 * Acá la cifra es la cantidad (`stack: "amount"`), la entrega va arriba a la derecha
 * (`trail`), el descuento se dice «desc. 10 %» y sólo cuando hay, y la unidad queda con su
 * lectura por defecto. Tocá una tarjeta: se abre con sus controles debajo, cada uno con el
 * nombre de la columna, y la papelera aparece en la que estás editando. El teclado es el
 * mismo que en la tabla: una parada, flechas, `Enter`/`F2`, `Escape` la deja como estaba.
 */
export const EnElTelefono: Story = {
  name: "En el teléfono",
  globals: { viewport: { value: "telefono", isRotated: false } },
  render: () => {
    const [lines, setLineas] = useState<Linea[]>(INICIAL);
    const [siguiente, setSiguiente] = useState(5);

    const COLUMNS: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        render: (l) => <span className="font-medium text-ink">{l.producto || "—"}</span>,
        edit: (l, set) => (
          <Select
            aria-label="Producto"
            value={l.producto}
            options={PRODUCTOS}
            onChange={(v) => set({ ...l, producto: v, unidad: UNIDAD[v] ?? "unidad" })}
          />
        ),
      },
      {
        id: "entrega",
        header: "entrega",
        stack: "trail",
        render: (l) => (
          <StatusDot tone={TONO_ENTREGA[l.entrega] ?? "neutral"} label={nombreEntrega(l)} />
        ),
        edit: (l, set) => (
          <Select
            aria-label="Entrega"
            value={l.entrega}
            options={ENTREGAS}
            onChange={(v) => set({ ...l, entrega: v })}
          />
        ),
      },
      {
        id: "unidad",
        header: "unidad",
        render: (l) => l.unidad,
      },
      {
        id: "cantidad",
        header: "cantidad",
        numeric: true,
        stack: "amount",
        render: (l) => (l.cantidad === null ? vacio : l.cantidad.toLocaleString("es-BO")),
        edit: (l, set) => (
          <NumberInput
            aria-label="Cantidad"
            value={l.cantidad}
            step={1}
            onChange={(v) => set({ ...l, cantidad: v })}
          />
        ),
      },
      {
        id: "descuento",
        header: "descuento %",
        numeric: true,
        render: (l) => (l.descuento === null ? vacio : `${l.descuento} %`),
        brief: (l) =>
          l.descuento === null || l.descuento === 0
            ? null
            : `desc. ${l.descuento.toLocaleString("es-BO")} %`,
        edit: (l, set) => (
          <NumberInput
            aria-label="Descuento %"
            value={l.descuento}
            step={0.5}
            onChange={(v) => set({ ...l, descuento: v })}
          />
        ),
      },
    ];

    return (
      <div className="flex min-h-screen flex-col gap-3 bg-ground p-3">
        <h1 className="px-1 text-lead font-semibold text-ink">Líneas del pedido S00142</h1>
        <div className="overflow-clip rounded-box border border-line bg-surface py-1">
          <EditableTable
            rows={lines}
            columns={COLUMNS}
            getRowId={(l) => l.id}
            onChange={(id, next) =>
              setLineas((prev) => prev.map((l) => (l.id === id ? next : l)))
            }
            onRemove={(id) => setLineas((prev) => prev.filter((l) => l.id !== id))}
            onAdd={() => {
              const id = String(siguiente);
              setLineas((prev) => [...prev, linea(id, "", "inmediata", 1, null)]);
              setSiguiente((n) => n + 1);
              return id;
            }}
            onDiscard={(id) => setLineas((prev) => prev.filter((l) => l.id !== id))}
            addLabel="Agregar un producto"
          />
        </div>
      </div>
    );
  },
};

interface Cobro {
  id: string;
  cliente: string;
  etiquetas: string[];
  vendedor: string | null;
  vence: string | null;
  monto: number | null;
  referencia: string;
}

const CLIENTES = CUSTOMER_OPTIONS.map((c) => ({ id: c.value, name: c.label, meta: c.value }));
const nombreCliente = (id: string) => CLIENTES.find((c) => c.id === id)?.name ?? "";
const etiquetasDe = (ids: readonly string[]) =>
  INVOICE_LABELS.filter((t) => ids.includes(t.value)).map((t) => ({
    id: t.value,
    label: t.label,
    ...(t.tone === undefined ? {} : { tone: t.tone }),
  }));

const COBROS: Cobro[] = [
  {
    id: "c1",
    cliente: CLIENTES[0]!.id,
    etiquetas: ["lbl-contrato"],
    vendedor: SALESPERSON_OPTIONS[0]!.value,
    vence: "2026-11-15",
    monto: 12500,
    referencia: "FAC/2026/0118",
  },
  {
    id: "c2",
    cliente: CLIENTES[1]!.id,
    etiquetas: ["lbl-anticipo", "lbl-reclamo"],
    vendedor: null,
    vence: "2026-11-30",
    monto: 3200,
    referencia: "FAC/2026/0121",
  },
];

/**
 * **Todos los campos en la celda.** Cada tipo de dato con su control de siempre, ahora dentro
 * de una fila: el cliente es un many2one (`Picker`), las etiquetas un many2many
 * (`TagsField`), el vendedor se busca escribiendo (`ComboBox`), el vencimiento es una fecha
 * con calendario (`DatePicker`), el monto un número y la referencia texto. Fuera de un
 * `Field` cada control toma su nombre de `aria-label`.
 *
 * **Agregar es escribir.** «Agregar un cobro» pone la fila nueva ya abierta, con el cursor en
 * el cliente. `Tab` recorre la fila y, pasado el último campo, abre la siguiente; pasada la
 * última, agrega otra. `Escape` sobre una fila recién agregada la descarta, y una que se
 * deja sin tocar se va sola.
 */
export const TodosLosCampos: Story = {
  render: function Render() {
    const [cobros, setCobros] = useState<Cobro[]>(COBROS);
    const [siguiente, setSiguiente] = useState(3);

    const COLUMNS: EditColumn<Cobro>[] = [
      {
        id: "cliente",
        header: "cliente",
        width: 260,
        render: (c) => nombreCliente(c.cliente) || vacio,
        edit: (c, set) => (
          <Picker
            aria-label="Cliente"
            items={CLIENTES}
            value={c.cliente}
            onChange={(id) => set({ ...c, cliente: id })}
            placeholder="Buscá un cliente o su NIT…"
          />
        ),
      },
      {
        id: "etiquetas",
        header: "etiquetas",
        width: 240,
        render: (c) =>
          c.etiquetas.length === 0 ? vacio : <Tags items={etiquetasDe(c.etiquetas)} />,
        edit: (c, set) => (
          <TagsField
            aria-label="Etiquetas"
            value={c.etiquetas}
            options={INVOICE_LABELS}
            onChange={(next) => set({ ...c, etiquetas: next })}
          />
        ),
      },
      {
        id: "vendedor",
        header: "vendedor",
        width: 200,
        render: (c) => c.vendedor ?? vacio,
        edit: (c, set) => (
          <ComboBox
            aria-label="Vendedor"
            value={c.vendedor}
            options={SALESPERSON_OPTIONS}
            onChange={(v) => set({ ...c, vendedor: v })}
          />
        ),
      },
      {
        id: "vence",
        header: "vence",
        width: 170,
        render: (c) =>
          c.vence === null ? vacio : <DateValue when={c.vence} format="date" />,
        edit: (c, set) => (
          <DatePicker
            aria-label="Vence"
            value={c.vence}
            onChange={(v) => set({ ...c, vence: v })}
          />
        ),
      },
      {
        id: "monto",
        header: "monto Bs.",
        width: 140,
        numeric: true,
        render: (c) => (c.monto === null ? vacio : c.monto.toLocaleString("es-BO")),
        edit: (c, set) => (
          <NumberInput
            aria-label="Monto"
            value={c.monto}
            min={0}
            onChange={(v) => set({ ...c, monto: v })}
          />
        ),
      },
      {
        id: "referencia",
        header: "referencia",
        width: 160,
        render: (c) => c.referencia || vacio,
        edit: (c, set) => (
          <TextInput
            aria-label="Referencia"
            mono
            spellCheck={false}
            value={c.referencia}
            onChange={(v) => set({ ...c, referencia: v })}
          />
        ),
      },
    ];

    return (
      <div className="flex flex-col gap-4 bg-ground p-8">
        <div className="overflow-clip rounded-box border border-line bg-surface">
          <EditableTable
            rows={cobros}
            columns={COLUMNS}
            getRowId={(c) => c.id}
            onChange={(id, next) =>
              setCobros((prev) => prev.map((c) => (c.id === id ? next : c)))
            }
            onRemove={(id) => setCobros((prev) => prev.filter((c) => c.id !== id))}
            onAdd={() => {
              const id = `c${siguiente}`;
              setCobros((prev) => [
                ...prev,
                {
                  id,
                  cliente: "",
                  etiquetas: [],
                  vendedor: null,
                  vence: null,
                  monto: null,
                  referencia: "",
                },
              ]);
              setSiguiente((n) => n + 1);
              return id;
            }}
            onDiscard={(id) => setCobros((prev) => prev.filter((c) => c.id !== id))}
            addLabel="Agregar un cobro"
          />
        </div>
      </div>
    );
  },
};

/* ================================================================== *
 *  WHAT THE BACKEND SAYS, CELL BY CELL
 * ================================================================== */

type Renglon = {
  id: string;
  producto: string;
  stock: number;
  servicio: boolean;
  entregada: boolean;
  cantidad: number | null;
  descuento: number | null;
};

const RENGLONES: Renglon[] = [
  {
    id: "1",
    producto: "Impresora térmica de tickets 80 mm",
    stock: 40,
    servicio: false,
    entregada: false,
    cantidad: 4,
    descuento: null,
  },
  {
    id: "2",
    producto: "Lector de códigos de barras USB",
    stock: 25,
    servicio: false,
    entregada: true,
    cantidad: 6,
    descuento: 5,
  },
  {
    id: "3",
    producto: "Rollo de papel térmico 80 × 80",
    stock: 10,
    servicio: false,
    entregada: false,
    cantidad: 24,
    descuento: 20,
  },
  {
    id: "4",
    producto: "Instalación en sitio (por hora)",
    stock: 0,
    servicio: true,
    entregada: false,
    cantidad: 3,
    descuento: null,
  },
];

/** The states a backend sends per line and field — here computed from the line itself. */
function estadoDe(r: Renglon, columna: string): EditCellState | null {
  if (columna === "cantidad") {
    return {
      required: true,
      error:
        r.cantidad === null
          ? "Poné una cantidad."
          : !r.servicio && r.cantidad > r.stock
            ? `Hay ${r.stock} en stock: bajá la cantidad o programá la entrega.`
            : null,
    };
  }
  if (columna === "descuento") {
    /* A service has no discount line here: the cell is not there on that row. */
    if (r.servicio) return { hidden: true };
    return r.descuento !== null && r.descuento > 15
      ? {
          flag: {
            tone: "warn",
            label: "Descuento sobre el 15 %",
            detail: "Lo aprueba gerencia.",
          },
        }
      : null;
  }
  return null;
}

/**
 * **Lo que dice el servidor, celda por celda.** La columna declara qué es para todas las
 * líneas; el servidor decide por línea:
 *
 * - la línea 2 ya se **entregó**: se lee, no se abre, y `Tab` la salta (`rowState`);
 * - la **cantidad** es obligatoria y tiene su **error** debajo del valor — «Hay 10 en stock…»
 *   en la línea 3 —, y el control lo recibe como `aria-invalid` y `aria-describedby`;
 * - un descuento sobre el 15 % lleva su **aviso en la celda** del descuento, no en la línea;
 * - la instalación es un servicio: su descuento **no está** (`hidden`).
 */
export const EstadoPorCelda: Story = {
  render: function Render() {
    const [renglones, setRenglones] = useState(RENGLONES);
    const numero = (v: number | null) => (v === null ? vacio : v.toLocaleString("es-BO"));
    return (
      <div className="flex flex-col gap-4 bg-ground p-8">
        <div className="max-w-[60rem] overflow-clip rounded-box border border-line bg-surface">
          <EditableTable<Renglon>
            rows={renglones}
            getRowId={(r) => r.id}
            layout="table"
            onChange={(id, next) =>
              setRenglones((all) => all.map((r) => (r.id === id ? next : r)))
            }
            cellState={estadoDe}
            rowState={(r) => (r.entregada ? { readonly: true } : null)}
            columns={[
              {
                id: "producto",
                header: "producto",
                render: (r) => (
                  <span className="flex flex-col">
                    <span>{r.producto}</span>
                    {r.entregada ? (
                      <span className="text-micro text-muted">entregada</span>
                    ) : null}
                  </span>
                ),
              },
              {
                id: "cantidad",
                header: "cantidad",
                width: 150,
                numeric: true,
                render: (r) => numero(r.cantidad),
                edit: (r, set) => (
                  <NumberInput
                    aria-label="Cantidad"
                    value={r.cantidad}
                    onChange={(v) => set({ ...r, cantidad: v })}
                  />
                ),
              },
              {
                id: "descuento",
                header: "descuento %",
                width: 150,
                numeric: true,
                render: (r) => (r.descuento === null ? vacio : `${r.descuento} %`),
                edit: (r, set) => (
                  <NumberInput
                    aria-label="Descuento %"
                    value={r.descuento}
                    onChange={(v) => set({ ...r, descuento: v })}
                  />
                ),
              },
            ]}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const row = (id: string) =>
      canvasElement.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!;
    /* Read: the error is under the value of line 3, and its discount carries its warning. */
    await expect(row("3")).toHaveTextContent("Hay 10 en stock");
    await expect(
      within(row("3")).getByRole("button", { name: /Descuento sobre el 15/ }),
    ).toBeVisible();
    /* The service has no discount. */
    await expect(row("4")).not.toHaveTextContent("%");

    /* The delivered line is read, not opened. */
    await userEvent.click(within(row("2")).getByText(/Lector de códigos/));
    await expect(within(row("2")).queryByRole("textbox")).toBeNull();

    /* Opened, the control of the wrong cell is invalid and described by its error. */
    await userEvent.click(within(row("3")).getByText(/Rollo de papel/));
    const cantidad = await within(row("3")).findByRole("textbox", { name: "Cantidad" });
    await expect(cantidad).toHaveAttribute("aria-invalid", "true");
    await expect(cantidad).toHaveAccessibleDescription(/Hay 10 en stock/);
    await userEvent.clear(cantidad);
    await userEvent.type(cantidad, "8");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(row("3")).not.toHaveTextContent("Hay 10 en stock"));

    /* Tab past line 1's last control passes over the delivered line 2 and opens line 3. */
    await userEvent.click(within(row("1")).getByText(/Impresora térmica/));
    const descuento = await within(row("1")).findByRole("textbox", { name: "Descuento %" });
    await userEvent.click(descuento);
    await userEvent.tab();
    await waitFor(() => expect(row("3").contains(document.activeElement)).toBe(true));
  },
};

/* ================================================================== *
 *  TWO THOUSAND LINES
 * ================================================================== */

const MUCHAS: Renglon[] = Array.from({ length: 2000 }, (_, i) => ({
  id: String(i + 1),
  producto: `Repuesto ${String(i + 1).padStart(4, "0")}`,
  stock: 100,
  servicio: false,
  entregada: false,
  cantidad: (i % 9) + 1,
  descuento: null,
}));

/**
 * **«Línea 1500: no hay tantas».** Lo que se rechazó de un documento largo está en una línea que
 * la tabla no dibujó. `goToRow` la trae a la vista y deja el cursor en ella; contesta `false`
 * cuando ninguna tabla de ahí la tiene.
 */
export const IrAUnaLineaLejana: Story = {
  render: function Render() {
    const [renglones, setRenglones] = useState(MUCHAS);
    const [dice, setDice] = useState("");
    const documento = useRef<HTMLDivElement>(null);
    const ir = (id: string) => () =>
      setDice(goToRow(documento.current, id) ? "" : `No hay línea ${id}`);
    return (
      <div className="flex flex-col gap-4 bg-ground p-8">
        <div className="flex gap-2">
          <Button onClick={ir("1500")}>Línea 1500: no hay tantas</Button>
          <Button onClick={ir("9999")}>Línea 9999</Button>
          <p role="status">{dice}</p>
        </div>
        <div
          ref={documento}
          className="max-w-[48rem] overflow-clip rounded-box border border-line bg-surface"
        >
          <EditableTable<Renglon>
            rows={renglones}
            getRowId={(r) => r.id}
            layout="table"
            height={480}
            onChange={(id, next) =>
              setRenglones((all) => all.map((r) => (r.id === id ? next : r)))
            }
            columns={[
              { id: "producto", header: "producto", render: (r) => r.producto },
              {
                id: "cantidad",
                header: "cantidad",
                width: 150,
                numeric: true,
                render: (r) => (r.cantidad === null ? vacio : r.cantidad),
              },
            ]}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvasElement.querySelectorAll("tr[data-row-id]").length).toBeLessThan(100),
    );
    await expect(canvasElement.querySelector('tr[data-row-id="1500"]')).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: /Línea 1500/ }));
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-row-id")).toBe("1500"),
    );
    const caja = canvas.getByRole("table").closest<HTMLElement>("[style*='height']")!;
    const linea = document.activeElement!.getBoundingClientRect();
    await expect(linea.top).toBeGreaterThan(caja.getBoundingClientRect().top);
    await expect(linea.bottom).toBeLessThan(caja.getBoundingClientRect().bottom);
    await userEvent.click(canvas.getByRole("button", { name: /Línea 9999/ }));
    await expect(await canvas.findByText("No hay línea 9999")).toBeVisible();
  },
};

/**
 * **Dos mil líneas.** Pasadas las doscientas, la tabla dibuja sólo las que se ven (como
 * `DataTable`): medidas, escribir en una línea de dos mil costaba un cuarto de segundo por
 * tecla, porque cada letra volvía a dibujar todas. Las flechas, `Home` y `End` llegan a
 * cualquiera — la traen a la vista y le dan el foco —, y la línea que se está escribiendo
 * queda dibujada aunque se la deje atrás con la rueda.
 */
export const DosMilLineas: Story = {
  render: function Render() {
    const [renglones, setRenglones] = useState(MUCHAS);
    return (
      <div className="flex flex-col gap-4 bg-ground p-8">
        <div className="max-w-[48rem] overflow-clip rounded-box border border-line bg-surface">
          <EditableTable<Renglon>
            rows={renglones}
            getRowId={(r) => r.id}
            layout="table"
            height={480}
            onChange={(id, next) =>
              setRenglones((all) => all.map((r) => (r.id === id ? next : r)))
            }
            columns={[
              { id: "producto", header: "producto", render: (r) => r.producto },
              {
                id: "cantidad",
                header: "cantidad",
                width: 150,
                numeric: true,
                render: (r) => (r.cantidad === null ? vacio : r.cantidad),
                edit: (r, set) => (
                  <NumberInput
                    aria-label="Cantidad"
                    value={r.cantidad}
                    onChange={(v) => set({ ...r, cantidad: v })}
                  />
                ),
              },
            ]}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole("table");
    /* Says the rows it has, draws the ones in view. */
    await expect(table).toHaveAttribute("aria-rowcount", "2001");
    await waitFor(() =>
      expect(canvasElement.querySelectorAll("tr[data-row-id]").length).toBeLessThan(100),
    );
    /* End reaches the last line, past everything drawn. */
    const first = canvasElement.querySelector<HTMLElement>('tr[data-row-id="1"]')!;
    first.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-row-id")).toBe("2000"),
    );
    /* And it is written in like any other. */
    await userEvent.keyboard("{Enter}");
    const cantidad = await canvas.findByRole("textbox", { name: "Cantidad" });
    await userEvent.clear(cantidad);
    await userEvent.type(cantidad, "42");
    await expect(cantidad).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(canvasElement.querySelector('tr[data-row-id="2000"]')).toHaveTextContent("42"),
    );
  },
};

type Priced = { id: string; code: string; price: string };

/* Las líneas que se volvieron a dibujar, por su identidad: React le avisa a un `Profiler` cada
   vez que dibuja lo que tiene adentro, y sólo entonces. */
const lineasDibujadas = new Set<string>();
const anotarLinea = (id: string) => {
  lineasDibujadas.add(id);
};

/** Las columnas, los controles y lo que hace cada tecla son otras funciones en cada dibujo, como
 *  los escribe cualquier pantalla. */
export const UnaLetraDibujaUnaLinea: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Escribir en una línea dibuja esa sola, tenga el documento cuatro o dos mil. Y el control que se está usando escribe siempre sobre lo último, aunque su fila no se haya dibujado de nuevo.",
      },
    },
  },
  render: function Render() {
    const [lineas, setLineas] = useState(INICIAL);
    const [vuelta, setVuelta] = useState(1);
    const columnas: EditColumn<Linea>[] = [
      {
        id: "producto",
        header: "producto",
        render: (l) => (
          <Profiler id={l.id} onRender={anotarLinea}>
            {l.producto}
          </Profiler>
        ),
      },
      {
        id: "unidad",
        header: "unidad",
        render: (l) => l.unidad,
        edit: (l, escribir) => (
          <TextInput
            aria-label="Unidad"
            value={l.unidad}
            onChange={(unidad) => escribir({ ...l, unidad })}
          />
        ),
      },
    ];
    return (
      <div className="flex flex-col gap-3 bg-surface p-4">
        <div>
          <Button onClick={() => setVuelta((ahora) => ahora + 1)}>
            {`Dibujar de nuevo (${vuelta})`}
          </Button>
        </div>
        <EditableTable
          rows={lineas}
          getRowId={(l) => l.id}
          columns={columnas}
          onChange={(id, linea) =>
            setLineas((todas) => todas.map((l) => (l.id === id ? linea : l)))
          }
          onRemove={(id) => setLineas((todas) => todas.filter((l) => l.id !== id))}
        />
      </div>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    /* Qué líneas dibuja de nuevo un gesto. */
    const dibujadas = async (gesto: () => Promise<void>) => {
      lineasDibujadas.clear();
      await gesto();
      return [...lineasDibujadas];
    };

    await step("La pantalla se dibuja de nuevo: ninguna línea", async () => {
      const lineas = await dibujadas(() =>
        userEvent.click(canvas.getByRole("button", { name: /Dibujar de nuevo/ })),
      );
      await expect(lineas).toEqual([]);
    });
    await step("Abrir una dibuja esa y la que tenía la parada del Tab", async () => {
      const abiertas = await dibujadas(() => userEvent.click(canvas.getByText("usuario")));
      await expect(abiertas.sort()).toEqual(["1", "2"]);
    });
    await step("Cada letra dibuja su línea y ninguna otra", async () => {
      const campo = canvas.getByRole("textbox", { name: "Unidad" });
      const escrita = await dibujadas(() => userEvent.type(campo, "s de la planta"));
      await expect(escrita).toEqual(["2"]);
      await expect(campo).toHaveValue("usuarios de la planta");
    });
    await step("Pasar a la siguiente dibuja las dos que cambian", async () => {
      const cambiadas = await dibujadas(() => userEvent.click(canvas.getByText("hora")));
      await expect(cambiadas.sort()).toEqual(["2", "3"]);
      await expect(canvas.getByText("usuarios de la planta")).toBeVisible();
    });
  },
};

/** Un RANGO pegado sobre la tabla llega entero a la aplicación, con la fila donde cayó; una
 *  palabra suelta sigue siendo del control. Sin esto, la planilla entera caía en una celda. */
export const PegarUnRango: Story = {
  render: function Render() {
    const [rows, setRows] = useState<Priced[]>([
      { id: "a", code: "SRV-001", price: "350" },
      { id: "b", code: "SRV-002", price: "420" },
    ]);
    return (
      <EditableTable<Priced>
        rows={rows}
        getRowId={(row) => row.id}
        onChange={(id, next) =>
          setRows((all) => all.map((row) => (row.id === id ? next : row)))
        }
        onPasteGrid={(grid, { rowId }) =>
          setRows((all) => {
            const from = Math.max(
              0,
              all.findIndex((row) => row.id === rowId),
            );
            return all.map((row, i) => {
              const cells = grid[i - from];
              return cells === undefined
                ? row
                : { ...row, code: cells[0] ?? row.code, price: cells[1] ?? row.price };
            });
          })
        }
        columns={[
          {
            id: "code",
            header: "Código",
            render: (row) => row.code,
            edit: (row, set) => (
              <TextInput
                aria-label="Código"
                value={row.code}
                onChange={(code) => set({ ...row, code })}
              />
            ),
          },
          { id: "price", header: "Precio", render: (row) => row.price },
        ]}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByText("SRV-002"));
    await userEvent.click(await c.findByRole("textbox", { name: "Código" }));
    await userEvent.paste("SRV-900\t990\n");
    await expect(await c.findByText("990")).toBeVisible();
    await expect(c.getByText("SRV-001")).toBeVisible();
    await expect(c.getByRole("textbox", { name: "Código" })).toHaveValue("SRV-900");
  },
};

type Pedida = { id: string; producto: string; precio: string };
const PEDIDAS: Pedida[] = [
  { id: "a", producto: "Cemento", precio: "58" },
  { id: "b", producto: "Fierro", precio: "72" },
  { id: "n", producto: "Entregar por la mañana", precio: "" },
  { id: "c", producto: "Arena", precio: "120" },
];

function Pedidas({ ancho }: { ancho: number }) {
  const [rows, setRows] = useState<readonly Pedida[]>(PEDIDAS);
  const [cayo, setCayo] = useState("");
  const tabla = useRef<HTMLDivElement>(null);
  const linea = (id: string) =>
    tabla.current!.querySelector<HTMLElement>(`[data-row-id="${id}"]`)!;
  return (
    <div className="flex flex-col gap-2" style={{ maxWidth: ancho }} ref={tabla}>
      <EditableTable<Pedida>
        rows={rows}
        getRowId={(row) => row.id}
        onChange={(id, next) =>
          setRows((all) => all.map((row) => (row.id === id ? next : row)))
        }
        onRemove={(id) => setRows((all) => all.filter((row) => row.id !== id))}
        onPasteGrid={(grid, { rowId, columnIds }) =>
          setCayo(
            `${String(grid.length)} filas en ${String(rowId)} · ${columnIds.join(", ")}`,
          )
        }
        bands={{
          kind: (row) => (row.id === "n" ? "note" : null),
          render: (row) => row.producto,
          edit: (row, set) => (
            <TextInput
              aria-label="Nota"
              value={row.producto}
              onChange={(producto) => set({ ...row, producto })}
            />
          ),
        }}
        columns={[
          {
            id: "producto",
            header: "Producto",
            render: (row) => row.producto,
            edit: (row, set) => (
              <TextArea
                aria-label="Producto"
                value={row.producto}
                onChange={(producto) => set({ ...row, producto })}
              />
            ),
          },
          {
            id: "precio",
            header: "Precio",
            numeric: true,
            render: (row) => row.precio,
            edit: (row, set) => (
              <TextInput
                aria-label="Precio"
                value={row.precio}
                onChange={(precio) => set({ ...row, precio })}
              />
            ),
            fill: (row, from) => ({ ...row, precio: from.precio }),
          },
        ]}
      />
      <output aria-label="Lo pegado">{cayo}</output>
      <div>
        <Button onClick={() => revealField(linea("c"))}>Ir a la última</Button>
      </div>
    </div>
  );
}

/** **Dos líneas de texto no son dos productos**: pegadas en una nota, o en una caja de varias
 *  líneas, son de esa caja. Una columna de precios pegada en un precio sí es un rango. */
export const PegarTexto: Story = {
  render: () => <Pedidas ancho={640} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const correo = "Entrega en obra\nPago a 30 días";
    await userEvent.click(c.getByText("Entregar por la mañana"));
    const nota = await c.findByRole("textbox", { name: "Nota" });
    await userEvent.click(nota);
    await userEvent.paste(correo);
    await expect(c.getByLabelText("Lo pegado")).toBeEmptyDOMElement();
    await expect(nota).toHaveValue("Entregar por la mañanaEntrega en obraPago a 30 días");

    await userEvent.click(c.getByText("Fierro"));
    const producto = await c.findByRole("textbox", { name: "Producto" });
    await userEvent.click(producto);
    await userEvent.paste(correo);
    await expect(c.getByLabelText("Lo pegado")).toBeEmptyDOMElement();
    await expect(producto).toHaveValue(`Fierro${correo}`);

    await userEvent.click(c.getByRole("textbox", { name: "Precio" }));
    await userEvent.paste("60\n75\n");
    await expect(c.getByLabelText("Lo pegado")).toHaveTextContent("2 filas en b · precio");
  },
};

/** **En una pantalla angosta es lo mismo**: el rango cae en la columna donde se pegó y Ctrl+D
 *  trae el valor de arriba, aunque la fila se lea como una ficha. */
export const PegarEnUnaFicha: Story = {
  render: () => <Pedidas ancho={320} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByText("Fierro"));
    const precio = await c.findByRole("textbox", { name: "Precio" });
    await userEvent.click(precio);
    await userEvent.paste("60\n75\n");
    await expect(c.getByLabelText("Lo pegado")).toHaveTextContent("2 filas en b · precio");
    await userEvent.keyboard("{Control>}d{/Control}");
    await waitFor(() => expect(c.getByRole("textbox", { name: "Precio" })).toHaveValue("58"));
  },
};

/** **Ir a una línea** desde un aviso (`revealField`): el foco queda en ella y Enter la abre. No
 *  cae en el botón que la quita, que es lo primero que se puede apretar. */
export const IrAUnaLinea: Story = {
  render: () => <Pedidas ancho={640} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const ultima = canvasElement.querySelector('[data-row-id="c"]');
    await userEvent.click(c.getByRole("button", { name: "Ir a la última" }));
    await waitFor(() => expect(ultima).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(c.getByRole("textbox", { name: "Producto" })).toHaveFocus());
    await expect(c.getByRole("textbox", { name: "Producto" })).toHaveValue("Arena");
    /* Ya abierta, va a su primera caja. */
    await userEvent.click(c.getByRole("button", { name: "Ir a la última" }));
  },
};

/** **Lo mismo que arriba**: Ctrl+D (o ⌘D) trae el valor de la fila anterior, como en cualquier
 *  planilla. La columna dice qué se copia (`fill`); una que no lo dice —un código— no se repite.
 *  Una sección en el medio no cuenta como fila. */
export const RellenarHaciaAbajo: Story = {
  render: function Render() {
    const [rows, setRows] = useState<Priced[]>([
      { id: "a", code: "SRV-001", price: "350" },
      { id: "s", code: "Instalación", price: "" },
      { id: "b", code: "SRV-002", price: "350" },
      { id: "c", code: "SRV-003", price: "90" },
    ]);
    return (
      <EditableTable<Priced>
        rows={rows}
        getRowId={(row) => row.id}
        onChange={(id, next) =>
          setRows((all) => all.map((row) => (row.id === id ? next : row)))
        }
        bands={{
          kind: (row) => (row.id === "s" ? "section" : null),
          render: (row) => row.code,
        }}
        columns={[
          {
            id: "code",
            header: "Código",
            render: (row) => row.code,
            edit: (row, set) => (
              <TextInput
                aria-label="Código"
                value={row.code}
                onChange={(code) => set({ ...row, code })}
              />
            ),
          },
          {
            id: "price",
            header: "Precio",
            numeric: true,
            render: (row) => row.price,
            fill: (row, above) => ({ ...row, price: above.price }),
            edit: (row, set) => (
              <NumberInput
                aria-label="Precio"
                value={row.price === "" ? null : Number(row.price)}
                onChange={(price) =>
                  set({ ...row, price: price === null ? "" : String(price) })
                }
              />
            ),
          },
        ]}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const fila = (id: string) =>
      canvasElement.querySelector<HTMLElement>(`tr[data-row-id="${id}"]`)!;
    await userEvent.click(c.getByText("SRV-002"));
    const precio = await c.findByRole("textbox", { name: "Precio" });
    /* A medio escribir, sobre un valor que ya era igual al de arriba: lo que se estaba
       escribiendo no vuelve después de la copia. */
    await userEvent.clear(precio);
    await userEvent.type(precio, "77");
    await userEvent.keyboard("{Control>}d{/Control}");
    await waitFor(() => expect(precio).toHaveValue("350"));
    await expect(precio).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(fila("b")).toHaveTextContent("350"));

    /* Un código no se repite. */
    await userEvent.click(c.getByText("SRV-003"));
    await userEvent.click(await c.findByRole("textbox", { name: "Código" }));
    await userEvent.keyboard("{Control>}d{/Control}");
    await expect(c.getByRole("textbox", { name: "Código" })).toHaveValue("SRV-003");
  },
};

/** **La cuenta, adentro de una línea.** Lo mismo que en cualquier campo de número: la fila no se
 *  entera de la cuenta a medias. Tab y Intro la escriben con la fila; Escape la suelta sin soltar
 *  lo demás de la fila. */
export const HacerLaCuentaEnUnaLinea: Story = {
  render: RellenarHaciaAbajo.render,
  play: async ({ canvasElement, step }) => {
    const c = within(canvasElement);
    const fila = (id: string) =>
      canvasElement.querySelector<HTMLElement>(`tr[data-row-id="${id}"]`)!;
    const precio = () => c.findByRole("textbox", { name: "Precio" });
    await step("Intro escribe la cuenta y termina la fila", async () => {
      await userEvent.click(c.getByText("SRV-001"));
      await userEvent.type(await precio(), "/4{Enter}");
      await waitFor(() => expect(fila("a")).toHaveTextContent("87.5"));
      await expect(c.queryByRole("textbox", { name: "Precio" })).toBeNull();
    });
    await step("Escape suelta la cuenta, no la fila", async () => {
      await userEvent.click(c.getByText("SRV-003"));
      await userEvent.type(await precio(), "*3{Escape}");
      await expect(await precio()).toHaveValue("90");
      await userEvent.keyboard("+10");
    });
    await step("tocar afuera la escribe con la fila", async () => {
      await userEvent.click(document.body);
      await waitFor(() => expect(fila("c")).toHaveTextContent("100"));
    });
  },
};
