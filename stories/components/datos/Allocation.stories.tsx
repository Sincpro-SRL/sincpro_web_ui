import {
  type Allocated,
  Allocation,
  allocationProblems,
  type AllocationRow,
  Button,
  Field,
  NumberInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * **Un monto sobre varias cosas.** Un cliente paga Bs. 5.000 y debe cuatro facturas; un flete se
 * reparte entre las líneas de una compra; un lote va a tres pedidos.
 *
 * «Llenar en orden» cierra una detrás de otra —la más vieja primero, si llegan en ese orden— y
 * «Repartir en proporción» da a cada una su parte por peso, **al centavo**: las partes suman el
 * monto. «Todo» le da a una lo que le falta, o lo que queda. Lo que queda está siempre a la
 * vista; si se da más de lo que hay, se dice y no se corta en silencio.
 *
 * El valor es cada parte por su id. `spreadInOrder`, `spreadByWeight` y `allocationProblems` son
 * funciones simples: un servidor reparte igual, y si se puede guardar con algo sin dueño lo
 * decide la aplicación.
 */
const meta = {
  title: "3 · Componentes/Datos/Reparto · un monto sobre varias cosas",
  component: Allocation,
  parameters: { layout: "padded" },
} satisfies Meta<typeof Allocation>;
export default meta;
type Story = StoryObj<typeof meta>;

const FACTURAS: AllocationRow[] = [
  { id: "98", label: "FAC/2026/0098", detail: "Venció hace 41 días", limit: 1850.5 },
  { id: "104", label: "FAC/2026/0104", detail: "Venció hace 12 días", limit: 2300 },
  { id: "115", label: "FAC/2026/0115", detail: "Vence en 5 días", limit: 4140 },
  { id: "120", label: "FAC/2026/0120", detail: "Vence en 20 días", limit: 960 },
];
const BOLIVIANOS = { style: "currency", currency: "BOB" } as const;
const EN_UN_PAGO = { item: "Factura", limit: "Saldo", given: "Se paga" };

/** Los números como se leen, sin el espacio que no se corta. */
const texto = (nodo: Element) => (nodo.textContent ?? "").replace(/\s/g, " ");

/** **Registrar un pago**: la más vieja primero, y lo que se cambia a mano. */
export const UnPagoSobreFacturas: Story = {
  args: { amount: 5000, items: FACTURAS, value: {} },
  render: function Render() {
    const [monto, setMonto] = useState<number | null>(5000);
    const [partes, setPartes] = useState<Allocated>({});
    const problemas = allocationProblems(monto ?? 0, FACTURAS, partes);
    return (
      <div className="flex max-w-3xl flex-col gap-4 rounded-box border border-line bg-surface p-4">
        <Field label="Monto recibido">
          <NumberInput value={monto} onChange={setMonto} format={BOLIVIANOS} min={0} />
        </Field>
        <Allocation
          amount={monto ?? 0}
          items={FACTURAS}
          value={partes}
          onChange={setPartes}
          format={BOLIVIANOS}
          headers={EN_UN_PAGO}
          leftNote="a favor del cliente"
        />
        <div>
          <Button
            role="primary"
            disabled={problemas.length > 0 || Object.keys(partes).length === 0}
          >
            Registrar el pago
          </Button>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const queda = () =>
      texto(canvasElement.querySelector("[data-ui='allocation.left']")!).trim();
    const caja = (factura: string) =>
      canvas.getByRole("textbox", { name: `Se paga, ${factura}` });

    await expect(queda()).toContain("5.000,00");
    await userEvent.click(canvas.getByRole("button", { name: "Llenar en orden" }));
    await expect(caja("FAC/2026/0098")).toHaveValue("1.850,50");
    await expect(caja("FAC/2026/0104")).toHaveValue("2.300,00");
    await expect(caja("FAC/2026/0115")).toHaveValue("849,50");
    await expect(caja("FAC/2026/0120")).toHaveValue("");
    await expect(caja("FAC/2026/0120")).toHaveAttribute("placeholder", "0,00");
    await expect(queda()).toContain("0,00");
    await expect(canvas.getAllByText("Cerrado")).toHaveLength(2);

    /* A mano, se da más de lo que hay: se dice cuánto, y no se deja registrar. */
    const nueva = caja("FAC/2026/0120");
    await userEvent.type(nueva, "960");
    await userEvent.tab();
    await waitFor(() => expect(canvas.getByText("Se pasa por")).toBeVisible());
    await expect(queda()).toContain("960,00");
    await expect(canvas.getByRole("button", { name: "Registrar el pago" })).toBeDisabled();

    /* «Todo» en la que se pasa la deja en lo que queda para ella. */
    await userEvent.click(canvas.getByRole("button", { name: "Todo a FAC/2026/0115" }));
    await expect(caja("FAC/2026/0115")).toHaveValue("");
    await expect(queda()).toContain("110,50");
    /* Se apaga al usarlo, y el foco no se pierde: adentro de un diálogo, Escape sigue andando. */
    const quitar = canvas.getByRole("button", { name: "Quitar todo" });
    await userEvent.click(quitar);
    await expect(queda()).toContain("5.000,00");
    await expect(quitar).toHaveAttribute("aria-disabled", "true");
    await expect(quitar).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Todo a FAC/2026/0120" }));
    await expect(caja("FAC/2026/0120")).toHaveValue("960,00");
    await expect(canvas.getByText("a favor del cliente")).toBeVisible();
  },
};

/**
 * **Más que el saldo de una factura.** Un pago guardado daba 500 a una que hoy debe 300: la caja
 * dice los 500 que tiene, y dice que son de más. Bajarlo es una decisión de la persona: el
 * número que se ve es siempre el que se guarda.
 */
export const MasQueSuSaldo: Story = {
  args: { amount: 5000, items: FACTURAS, value: {} },
  render: function Render() {
    const [partes, setPartes] = useState<Allocated>({ "120": 500 });
    return (
      <div className="flex max-w-3xl flex-col gap-4 rounded-box border border-line bg-surface p-4">
        <Allocation
          amount={5000}
          items={FACTURAS.map((una) => (una.id === "120" ? { ...una, limit: 300 } : una))}
          value={partes}
          onChange={setPartes}
          format={BOLIVIANOS}
          headers={EN_UN_PAGO}
        />
        <output aria-label="Se guarda">{JSON.stringify(partes)}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const caja = canvas.getByRole("textbox", { name: "Se paga, FAC/2026/0120" });
    await expect(caja).toHaveValue("500,00");
    await expect(caja).toBeInvalid();
    await expect(caja).toHaveAccessibleDescription(/^Más que Bs?\s?300,00$/);

    /* Escribir de más tampoco se corta al salir. */
    await userEvent.clear(caja);
    await userEvent.type(caja, "1500");
    await userEvent.tab();
    await expect(caja).toHaveValue("1.500,00");
    await expect(canvas.getByLabelText("Se guarda")).toHaveTextContent('{"120":1500}');

    await userEvent.click(canvas.getByRole("button", { name: "Todo a FAC/2026/0120" }));
    await expect(caja).toHaveValue("300,00");
    await expect(caja).toBeValid();
    /* Ya tiene lo que puede: el botón se apaga sin soltar el foco. */
    await expect(canvas.getByRole("button", { name: "Todo a FAC/2026/0120" })).toHaveFocus();
  },
};

const LINEAS: AllocationRow[] = [
  { id: "1", label: "Cemento gris 50 kg", detail: "12 bolsas · 600 kg", weight: 600 },
  { id: "2", label: "Fierro corrugado 12 mm", detail: "40 barras · 427 kg", weight: 427 },
  { id: "3", label: "Látex blanco 18 l", detail: "6 baldes · 150 kg", weight: 150 },
];

/** **Un flete entre las líneas**, por peso. Nada tiene un máximo, y los centavos cierran. */
export const UnFletePorPeso: Story = {
  args: { amount: 800, items: LINEAS, value: {} },
  render: function Render() {
    const [partes, setPartes] = useState<Allocated>({});
    return (
      <div className="max-w-2xl rounded-box border border-line bg-surface p-4">
        <Allocation
          amount={800}
          items={LINEAS}
          value={partes}
          onChange={setPartes}
          spread={["weight"]}
          format={BOLIVIANOS}
          headers={{ item: "Línea", given: "Flete" }}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Repartir en proporción" }));
    const valores = canvas
      .getAllByRole("textbox")
      .map((caja) => (caja as HTMLInputElement).value);
    await expect(valores).toEqual(["407,82", "290,23", "101,95"]);
    await expect(canvas.queryByRole("columnheader", { name: "Pendiente" })).toBeNull();
  },
};

/** **Registrado**: se lee lo que se aplicó. En una pantalla angosta el saldo va bajo el nombre. */
export const YaRegistrado: Story = {
  args: { amount: 5000, items: FACTURAS, value: {} },
  render: () => (
    <div className="flex flex-col gap-6">
      {[768, 360].map((ancho) => (
        <div
          key={ancho}
          style={{ maxWidth: ancho }}
          className="rounded-box border border-line bg-surface p-4"
        >
          <Allocation
            amount={5000}
            items={FACTURAS}
            value={{ "98": 1850.5, "104": 2300 }}
            format={BOLIVIANOS}
            headers={EN_UN_PAGO}
            leftNote="a favor del cliente"
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.queryByRole("button")).toBeNull();
    const [ancha, angosta] = canvas.getAllByRole("group");
    await expect(within(ancha!).getByRole("columnheader", { name: "Saldo" })).toBeVisible();
    await expect(within(angosta!).queryByRole("columnheader", { name: "Saldo" })).toBeNull();
    await expect(angosta!.scrollWidth).toBeLessThanOrEqual(angosta!.clientWidth);
  },
};

/** **Una moneda sin centavos**: los que escribe `format` son los que se reparten. */
export const SinCentavos: Story = {
  name: "Una moneda sin centavos",
  tags: ["!screen"],
  args: { amount: 1000, items: LINEAS, value: {} },
  render: function Render() {
    const [partes, setPartes] = useState<Allocated>({});
    return (
      <div className="max-w-2xl">
        <Allocation
          amount={1000}
          items={LINEAS}
          value={partes}
          onChange={setPartes}
          spread={["weight"]}
          format={{ style: "currency", currency: "CLP" }}
        />
        <Allocation
          amount={1000}
          items={LINEAS}
          value={{}}
          mode="read"
          format={{ maximumFractionDigits: 0 }}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Repartir en proporción" }));
    const valores = canvas
      .getAllByRole("textbox")
      .map((caja) => Number((caja as HTMLInputElement).value.replace(".", "")));
    await expect(valores.every(Number.isInteger)).toBe(true);
    await expect(valores.reduce((suma, valor) => suma + valor, 0)).toBe(1000);
  },
};
