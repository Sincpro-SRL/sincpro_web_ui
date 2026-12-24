import { Button, DocumentTrail, Requirements, Signatures } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CreditCard, FileText, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { REQUESTS } from "../../support/erp-stages";

const meta: Meta = {
  title: "3 · Componentes/Registro/Etapas · requisitos, firmas y rastro",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Tres respuestas alrededor de la barra de estado: qué falta para pasar de etapa, a quién le toca aprobar, y de dónde viene y qué generó este documento. Ninguna decide una regla: dibujan lo que contesta el servidor.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/** Lo que falta se dice ANTES de apretar el botón, con la forma de resolverlo al lado. Al
 *  cumplirse, la acción se va y el encabezado pasa a «listo». */
export const Requisitos: Story = {
  render: function Render() {
    const [paid, setPaid] = useState(false);
    return (
      <Requirements
        stage="Cobrado"
        items={[
          { id: "order", label: "Pedido confirmado", done: true, detail: "11/09/2026" },
          { id: "invoice", label: "Factura emitida", done: true, detail: "FAC/2026/0115" },
          {
            id: "payment",
            label: "Cobro registrado",
            done: paid,
            detail: paid ? "PAG/2026/0088" : "vence el 12/11/2026",
            action: (
              <Button size="sm" role="secondary" onClick={() => setPaid(true)}>
                Registrar pago
              </Button>
            ),
          },
          { id: "survey", label: "Encuesta al cliente", done: false, optional: true },
        ]}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText("falta 1 de 3")).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Registrar pago" }));
    await expect(c.getByText("listo")).toBeVisible();
    await expect(c.queryByRole("button", { name: "Registrar pago" })).toBeNull();
  },
};

/** «Pendiente» no dice a quién llamar: acá se ve de quién es el turno, y el motivo de un
 *  rechazo queda en la firma que lo dio. */
export const Firmas: Story = {
  render: () => (
    <div className="grid gap-4 lg:grid-cols-2">
      <Signatures items={REQUESTS[0]!.signatures} />
      <Signatures
        title="Rechazada"
        items={[
          { id: "a", by: "Carla Rojas", state: "signed", at: "2026-11-02" },
          {
            id: "b",
            by: "Verónica Salas",
            state: "refused",
            at: "2026-11-03",
            note: "Falta la segunda cotización.",
          },
        ]}
      />
    </div>
  ),
};

/** Un pedido se factura muchas veces, así que cada paso tiene N documentos; el paso vacío se
 *  queda, porque «todavía no se cobró» es la respuesta. */
export const Rastro: Story = {
  render: function Render() {
    const [said, setSaid] = useState("");
    const invoice = (n: number) => ({
      id: `f${n}`,
      name: `FAC/2026/011${n}`,
      detail: "Bs. 390,00",
      state: { label: "publicada", tone: "info" as const },
      onOpen: () => setSaid(`abrir FAC/2026/011${n}`),
    });
    return (
      <div className="flex flex-col gap-2">
        <DocumentTrail
          current="s"
          onMore={(step) => setSaid(`ver todas: ${step.label}`)}
          steps={[
            {
              id: "order",
              label: "Pedido",
              icon: ShoppingCart,
              documents: [
                {
                  id: "s",
                  name: "S00142",
                  detail: "Mensual",
                  state: { label: "confirmado", tone: "good" },
                },
              ],
            },
            {
              id: "invoices",
              label: "Facturas",
              icon: FileText,
              documents: [1, 2, 3, 4, 5].map(invoice),
            },
            { id: "payments", label: "Cobros", icon: CreditCard, documents: [] },
          ]}
        />
        <output className="text-meta text-muted">{said}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: /FAC\/2026\/0112/ }));
    await expect(c.getByText("abrir FAC/2026/0112")).toBeVisible();
    /* The document on screen is not a way to itself. */
    await expect(c.queryByRole("button", { name: /S00142/ })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: "y 2 más" }));
    await expect(c.getByText("ver todas: Facturas")).toBeVisible();
    await expect(c.getByText("Todavía no")).toBeVisible();
  },
};

/** En un teléfono los pasos van uno debajo del otro, y la flecha señala el siguiente. */
export const RastroEnElTelefono: Story = {
  ...Rastro,
  globals: { viewport: { value: "telefono", isRotated: false } },
  play: async ({ canvasElement }) => {
    const [order, invoices] = within(canvasElement)
      .getAllByText(/^(Pedido|Facturas)$/)
      .map((one) => one.closest("li")!);
    const arrow = order!.querySelector(":scope > svg")!.getBoundingClientRect();
    await expect(arrow.top).toBeGreaterThan(
      order!.firstElementChild!.getBoundingClientRect().bottom - 1,
    );
    await expect(arrow.bottom).toBeLessThanOrEqual(invoices!.getBoundingClientRect().top + 1);
  },
};
