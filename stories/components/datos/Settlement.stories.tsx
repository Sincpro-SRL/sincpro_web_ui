import { Settlement, type SettlementDocument } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banknote, CalendarDays, FileText } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * **Qué pagó qué, en un solo dibujo.** Un pago y las cuotas que paga; una factura y los pagos
 * que la cerraron. Se lee igual desde los dos lados: lo que paga va primero, la flecha, y lo
 * pagado. `current` marca dónde estás, así que ir del pago a la cuota cambia la marca y no el
 * dibujo.
 *
 * Lo que no cuadra se dice: «Sin aplicar» si el pago da más, «Falta pagar» si da menos. En el
 * teléfono un lado va debajo del otro y cada documento es una fila que se toca entera.
 */
const meta = {
  title: "3 · Componentes/Datos/Pago y lo que paga",
  component: Settlement,
  parameters: { layout: "padded" },
} satisfies Meta<typeof Settlement>;
export default meta;
type Story = StoryObj<typeof meta>;

const BOLIVIANOS = { style: "currency", currency: "BOB" } as const;

const PAGO: SettlementDocument = {
  id: "pago-10",
  label: "Pago N.º 0010",
  detail: "Efectivo · 27/12/2026",
  amount: "50.00",
  state: { label: "Aprobado", tone: "good" },
  icon: Banknote,
};
const CUOTAS: readonly SettlementDocument[] = [
  { id: "cuota-10", label: "Octubre de 2026", detail: "Venció el 31/10/2026" },
  { id: "cuota-11", label: "Noviembre de 2026", detail: "Venció el 30/11/2026" },
].map((cuota) => ({
  ...cuota,
  amount: "25.00",
  state: { label: "Pagada", tone: "good" },
  icon: CalendarDays,
}));

const texto = (nodo: Element) => (nodo.textContent ?? "").replace(/\s/g, " ");
const dibujo = (canvas: HTMLElement) =>
  canvas.querySelector<HTMLElement>("[data-ui='settlement']")!;

/** Va de un registro al otro: el dibujo no cambia, cambia dónde estás. */
function IdaYVuelta() {
  const [aqui, setAqui] = useState("pago-10");
  const abre = (documento: SettlementDocument) => ({
    ...documento,
    onOpen: () => setAqui(documento.id),
  });
  return (
    <Settlement
      from={{ title: "Pago", documents: [abre(PAGO)] }}
      to={{ title: "Cuotas que paga", documents: CUOTAS.map(abre) }}
      current={aqui}
      format={BOLIVIANOS}
    />
  );
}

/** **Del pago a la cuota y de vuelta**: el mismo dibujo, y la marca de dónde estás. */
export const DelPagoALaCuota: Story = {
  name: "Del pago a la cuota, y de vuelta",
  args: { from: { title: "", documents: [] }, to: { title: "", documents: [] } },
  render: () => <IdaYVuelta />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const aqui = () => canvasElement.querySelector<HTMLElement>("[aria-current='true']")!;
    await expect(aqui()).toHaveAttribute("data-key", "pago-10");
    await expect(dibujo(canvasElement)).toHaveAttribute("data-balance", "even");
    // The one being read does not open; the others do.
    await expect(canvas.queryByRole("button", { name: /Pago N\.º 0010/ })).toBeNull();

    await userEvent.click(canvas.getByRole("button", { name: /Noviembre de 2026/ }));
    await expect(aqui()).toHaveAttribute("data-key", "cuota-11");
    await expect(aqui().textContent).toContain("Estás aquí");

    await userEvent.click(canvas.getByRole("button", { name: /Pago N\.º 0010/ }));
    await expect(aqui()).toHaveAttribute("data-key", "pago-10");
  },
};

/** **En el teléfono**: el pago arriba, lo que paga debajo, y cada fila es un botón. */
export const EnElTelefono: Story = {
  ...DelPagoALaCuota,
  name: "En el teléfono",
  globals: { viewport: { value: "telefono", isRotated: false } },
  play: async ({ canvasElement }) => {
    const lado = (nombre: string) =>
      canvasElement
        .querySelector<HTMLElement>(`[data-ui='settlement.${nombre}']`)!
        .getBoundingClientRect();
    await expect(lado("to").top).toBeGreaterThan(lado("from").bottom);
    for (const fila of within(canvasElement).getAllByRole("button"))
      await expect(fila.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};

/** **Una factura con dos pagos y un saldo**: lo que falta se dice, al centavo. */
export const FacturaConSaldo: Story = {
  name: "Factura con saldo",
  args: {
    from: {
      title: "Pagos",
      documents: [
        {
          id: "a",
          label: "Transferencia",
          detail: "12/11/2026",
          amount: 1000.1,
          icon: Banknote,
        },
        { id: "b", label: "Efectivo", detail: "03/12/2026", amount: 200.2, icon: Banknote },
      ],
    },
    to: {
      title: "Factura",
      documents: [{ id: "f", label: "FAC/2026/0098", amount: 1850.5, icon: FileText }],
    },
    current: "f",
    format: BOLIVIANOS,
  },
  play: async ({ canvasElement }) => {
    await expect(dibujo(canvasElement)).toHaveAttribute("data-balance", "due");
    await expect(texto(dibujo(canvasElement))).toMatch(/Falta pagarBs ?650,20/);
  },
};

/** **Un pago que da de más**: lo que no se aplicó a nada queda a la vista. */
export const PagoConSobrante: Story = {
  name: "Pago con sobrante",
  args: {
    from: { title: "Pago", documents: [{ ...PAGO, amount: "60.00" }] },
    to: { title: "Cuotas que paga", documents: CUOTAS },
    current: "pago-10",
    format: BOLIVIANOS,
  },
  play: async ({ canvasElement }) => {
    await expect(dibujo(canvasElement)).toHaveAttribute("data-balance", "left");
    await expect(texto(dibujo(canvasElement))).toMatch(/Sin aplicarBs ?10,00/);
  },
};

/** **Una cuota que nadie pagó**: el lugar del pago existe y dice que está vacío. */
export const SinPago: Story = {
  name: "Todavía sin pago",
  args: {
    from: { title: "Pago", documents: [], empty: "Todavía no tiene un pago" },
    to: {
      title: "Cuota",
      documents: [{ ...CUOTAS[0]!, state: { label: "Pendiente", tone: "warn" } }],
    },
    current: "cuota-10",
    format: BOLIVIANOS,
  },
  play: async ({ canvasElement }) => {
    await expect(dibujo(canvasElement)).toHaveAttribute("data-balance", "open");
    await expect(texto(dibujo(canvasElement))).toContain("Todavía no tiene un pago");
    await expect(texto(dibujo(canvasElement))).not.toContain("Falta pagar");
  },
};

/** **Solo una parte a la mano**: un servicio manda las cuotas por páginas. Lo que falta se dice, y
 *  un saldo nunca se calcula con una parte: sin el total del servicio, no hay saldo. */
export const UnaPaginaDeCuotas: Story = {
  name: "Una página de cuotas",
  args: {
    from: { title: "Pago", documents: [{ ...PAGO, amount: "1500.00" }] },
    to: { title: "Cuotas que paga", documents: CUOTAS, count: 60 },
    current: "pago-10",
    format: BOLIVIANOS,
  },
  render: (args) => (
    <div className="flex flex-col gap-6">
      <Settlement {...args} />
      <Settlement {...args} to={{ ...args.to, total: "1500.00" }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [sinTotal, conTotal] = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-ui='settlement']"),
    ];
    await expect(sinTotal!).toHaveAttribute("data-balance", "open");
    await expect(texto(sinTotal!)).toContain("Y 58 más");
    await expect(texto(sinTotal!)).not.toMatch(/Sin aplicar|Total/);

    await expect(conTotal!).toHaveAttribute("data-balance", "even");
    await expect(texto(conTotal!)).toMatch(/Y 58 másTotalBs ?1\.?500,00/);
  },
};
