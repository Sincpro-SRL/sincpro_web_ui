import { DensityProvider, Metric, Metrics, ReportTable } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/* El balance vive en `support/erp-lists.ts`: lo miran esta pieza Y el arquetipo
   de lista con `present="report"`, y un fixture copiado es la primera manera de
   que las dos historias dejen de mostrar lo mismo. */
import { BALANCE_COLUMNS as COLUMNS, BALANCE_ROWS as FILAS } from "../../support/erp-lists";

const meta: Meta<typeof ReportTable> = {
  title: "3 · Componentes/Datos/Informe · jerarquía que termina en totales",
  component: ReportTable,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "La tabla que SUMA: un balance, un estado de resultados, la antigüedad de las cuentas por cobrar. No es `DataTable` con otro CSS — ahí cada fila es una cosa del mismo tipo y se ordena; acá el orden ES el reporte, y ordenarlo por importe lo destruye (`Total activos` quedaría en el medio).",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ReportTable>;

/**
 * **Un balance general.** Cuatro clases de fila y se distinguen sin leer:
 * sección con banda, grupo en negrita, línea normal, total con filete arriba.
 *
 * Los ceros se apagan. Un balance tiene más ceros que números, y dibujarlos con
 * la misma tinta obliga a leer cuarenta renglones para encontrar los seis que
 * dicen algo. Los negativos van en rojo porque un signo menos delante de siete
 * dígitos es un píxel — y es el píxel que cambia lo que significa el renglón.
 *
 * Abrí *Efectivo y equivalentes* o *Cuentas por pagar*.
 */
export const Balance: Story = {
  render: () => (
    <div className="bg-ground p-8">
      <div className="mx-auto max-w-[56rem] overflow-hidden rounded-box border border-line bg-surface py-3">
        <ReportTable
          columns={COLUMNS}
          rows={FILAS}
          defaultOpen={["efectivo"]}
          caption="Balance general · SINCPRO S.R.L. · en Bs."
        />
      </div>
    </div>
  ),
};

/** En un panel angosto el reporte no se vuelve ilegible: se aprieta. La sangría
 *  y el filete de los totales son lo que sobrevive, porque son lo que dice qué
 *  es cada renglón. */
export const EnUnPanel: Story = {
  render: () => (
    <div className="bg-ground p-6">
      <div className="w-[26rem] overflow-hidden rounded-box border border-line bg-surface py-2">
        <DensityProvider value="compact">
          <ReportTable
            columns={[COLUMNS[0]!]}
            rows={FILAS.slice(0, 8)}
            defaultOpen={["efectivo"]}
          />
        </DensityProvider>
      </div>
    </div>
  ),
};

/* Un informe PLANO: secciones con sus líneas y nada que abrir. Es la otra mitad
   de la familia y no un caso degenerado — un tablero de indicadores no tiene
   jerarquía que desplegar, tiene grupos de medidas, y meterle chevrones que no
   abren nada es prometer una profundidad que no existe. */
const INDICADORES = [
  { id: "efectivo", label: "Efectivo", kind: "section" as const, level: 0, values: [null] },
  { id: "e1", label: "Efectivo recibido", level: 1, values: [766019.65] },
  { id: "e2", label: "Efectivo gastado", level: 1, values: [-853406.67] },
  { id: "e3", label: "Superávit de efectivo", level: 1, values: [-87387.02] },
  { id: "e4", label: "Balance bancario de cierre", level: 1, values: [263010.32] },

  { id: "rent", label: "Rentabilidad", kind: "section" as const, level: 0, values: [null] },
  { id: "r1", label: "Ingreso", level: 1, values: [408885.9] },
  { id: "r2", label: "Costo de ingresos", level: 1, values: [0] },
  { id: "r3", label: "Ganancia bruta", level: 1, values: [408885.9] },
  { id: "r4", label: "Gastos", level: 1, values: [425986.88] },
  { id: "r5", label: "Ganancias netas", level: 1, values: [-16895.66] },

  { id: "bal", label: "Balance general", kind: "section" as const, level: 0, values: [null] },
  { id: "b1", label: "Por cobrar", level: 1, values: [23422.26] },
  { id: "b2", label: "Por pagar", level: 1, values: [-10587.36] },
  { id: "b3", label: "Activos netos", level: 1, values: [411139.0] },

  { id: "pos", label: "Posición", kind: "section" as const, level: 0, values: [null] },
  { id: "p1", label: "Promedio de días de los deudores", level: 1, values: [20.9] },
  { id: "p2", label: "Promedio de días de los acreedores", level: 1, values: [9.0] },
  { id: "p3", label: "Pronóstico de efectivo a corto plazo", level: 1, values: [12834.9] },
];

const BALANCE_1 = [
  {
    id: "saldo",
    header: "Balance",
    format: (n: number) =>
      `Bs. ${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  },
];

/**
 * **Plano.** Secciones con sus líneas, sin nada que desplegar. Mismo componente
 * y misma gramática de filas —`section` lleva banda, `line` va normal— sólo que
 * ninguna fila declara `children`, así que no aparece ningún chevron.
 *
 * Los ceros se apagan igual y los negativos siguen en rojo: eso es de la tabla,
 * no de la variante.
 */
export const Plano: Story = {
  render: () => (
    <div className="bg-ground p-8">
      <div className="mx-auto max-w-[44rem] overflow-hidden rounded-box border border-line bg-surface py-3">
        <ReportTable columns={BALANCE_1} rows={INDICADORES} />
      </div>
    </div>
  ),
};

export const FlujoDeCaja: Story = {
  tags: ["screen"],
  render: function Render() {
    const [detail, setDetail] = useState("");
    const months = [
      "Ene",
      "Feb",
      "Mar",
      "Abr",
      "May",
      "Jun",
      "Jul",
      "Ago",
      "Sep",
      "Oct",
      "Nov",
      "Dic",
    ];
    const money = (n: number) => n.toLocaleString("es-BO");
    return (
      <div className="flex flex-col gap-4 bg-surface p-4">
        <h2 className="text-title font-semibold text-ink">Flujo de caja · 2026</h2>
        <Metrics>
          <Metric label="Saldo inicial" value="Bs 18.000" detail="1 de enero" />
          <Metric
            label="Saldo a junio"
            value="Bs 34.000"
            detail="Cierre del primer semestre"
          />
          <Metric
            label="Saldo proyectado"
            value="Bs 46.000"
            detail="31 de diciembre"
            tone="info"
          />
        </Metrics>
        <ReportTable
          caption="Movimientos mensuales en bolivianos"
          defaultOpen={["out"]}
          columns={months.map((header, i) => ({
            id: String(i + 1),
            header,
            format: money,
            projected: i >= 6,
          }))}
          rows={[
            {
              id: "start",
              kind: "total",
              label: "Saldo inicial",
              values: [
                18000, 21000, 26000, 24000, 29000, 31000, 34000, 36000, 38000, 40000, 42000,
                44000,
              ],
            },
            {
              id: "in",
              kind: "group",
              label: "Cobros",
              values: [
                8000, 10000, 4000, 11000, 8000, 9000, 8000, 8000, 8000, 8000, 8000, 8000,
              ],
            },
            {
              id: "out",
              kind: "section",
              label: "Gastos operativos",
              values: [
                -5000, -5000, -6000, -6000, -6000, -6000, -6000, -6000, -6000, -6000, -6000,
                -6000,
              ],
              children: [
                {
                  id: "rent",
                  level: 1,
                  label: "Alquiler",
                  values: [
                    -5000, -5000, -5000, -5000, -5000, -5000, -5000, -5000, -5000, -5000,
                    -5000, -5000,
                  ],
                  onClick: () => setDetail("Cuenta de alquiler"),
                },
                {
                  id: "service",
                  level: 1,
                  label: "Servicios",
                  values: [
                    null,
                    0,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                    -1000,
                  ],
                },
              ],
            },
            {
              id: "end",
              kind: "total",
              label: "Saldo final",
              values: [
                21000, 26000, 24000, 29000, 31000, 34000, 36000, 38000, 40000, 42000, 44000,
                46000,
              ],
            },
          ]}
          onCell={({ row, column, value }) =>
            setDetail([row.label, column.header, value].join(" · "))
          }
        />
        <output className="text-meta text-muted">{detail}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText(/Proyectado|Projected/)).toHaveAttribute("colspan", "6");
    await userEvent.click(c.getByRole("button", { name: /Alquiler.*Abr/ }));
    await expect(c.getByText("Alquiler · Abr · -5000")).toBeVisible();
    await expect(c.queryByRole("button", { name: /Servicios.*Ene/ })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: /Servicios.*Feb/ }));
    await expect(c.getByText("Servicios · Feb · 0")).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: /Gastos operativos/, expanded: true }),
    );
    await expect(c.queryByText("Alquiler")).toBeNull();
    await expect(c.getByRole("button", { name: /Gastos operativos.*Mar/ })).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: /Gastos operativos/, expanded: false }),
    );
  },
};
