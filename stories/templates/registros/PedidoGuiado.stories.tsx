import type { ViewProps, ViewSpec } from "@sincpro/web-composer";
import { Button, DocumentTrail, Record, Requirements, useToast } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CreditCard, FileText, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Workspace } from "../../support/composer";

/**
 * Context: **un registro que dice qué le falta.** La barra de estado contesta «dónde está»;
 * `Requirements`, «por qué sigue acá», y cada faltante trae cómo resolverlo. `DocumentTrail` es
 * la venta entera en una línea. Los tres leen el MISMO dato: al registrar el cobro cambian la
 * etapa, el requisito y el rastro a la vez.
 */
const meta: Meta = {
  tags: ["screen"],
  title: "5 · Plantillas/Registros/Pedido guiado · qué falta y su rastro",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

const STAGES = [
  { id: "quote", label: "Cotización" },
  { id: "order", label: "Pedido" },
  { id: "invoiced", label: "Facturado" },
  { id: "paid", label: "Cobrado" },
];

function Order({ api }: ViewProps) {
  const toast = useToast();
  const [paid, setPaid] = useState(false);
  useEffect(() => api.setTitle("S00142"), [api]);
  const pay = () => {
    setPaid(true);
    toast.show({
      message: "Se registró el cobro de FAC/2026/0115.",
      tone: "good",
      action: { label: "Deshacer", onSelect: () => setPaid(false) },
    });
  };
  return (
    <Record
      identity={{
        icon: ShoppingCart,
        title: "S00142",
        subtitle: "Clínica San Gabriel S.A.",
        figure: { label: "Total", value: "Bs. 390,00" },
      }}
    >
      <Record.Rail>
        <Record.Actions>
          <Button
            role={paid ? "secondary" : "primary"}
            size="sm"
            disabled={paid}
            onClick={pay}
          >
            Registrar pago
          </Button>
        </Record.Actions>
        <Record.Status stages={STAGES} current={paid ? "paid" : "invoiced"} />
      </Record.Rail>
      <Record.Paper>
        <Requirements
          stage="Cobrado"
          items={[
            { id: "order", label: "Pedido confirmado", done: true, detail: "13/10/2026" },
            { id: "invoice", label: "Factura emitida", done: true, detail: "FAC/2026/0115" },
            {
              id: "payment",
              label: "Cobro registrado",
              done: paid,
              detail: paid ? "PAG/2026/0088" : "vence el 12/11/2026",
              action: (
                <Button role="secondary" size="sm" onClick={pay}>
                  Resolver
                </Button>
              ),
            },
          ]}
        />
        <DocumentTrail
          current="S00142"
          steps={[
            {
              id: "order",
              label: "Pedido",
              icon: ShoppingCart,
              documents: [
                {
                  id: "S00142",
                  name: "S00142",
                  detail: "Bs. 390,00",
                  state: { label: "confirmado", tone: "good" },
                },
              ],
            },
            {
              id: "invoice",
              label: "Facturas",
              icon: FileText,
              documents: [
                {
                  id: "f",
                  name: "FAC/2026/0115",
                  detail: "Bs. 390,00",
                  state: paid
                    ? { label: "pagada", tone: "good" }
                    : { label: "sin pagar", tone: "warn" },
                  onOpen: () => toast.show({ message: "Se abriría FAC/2026/0115." }),
                },
              ],
            },
            {
              id: "payment",
              label: "Cobros",
              icon: CreditCard,
              documents: paid
                ? [{ id: "p", name: "PAG/2026/0088", detail: "Bs. 390,00" }]
                : [],
            },
          ]}
        />
      </Record.Paper>
    </Record>
  );
}

const VIEWS: readonly ViewSpec[] = [
  {
    domain: "ventas",
    kind: "pedido",
    title: () => "S00142",
    icon: ShoppingCart,
    load: async () => Order,
  },
];

export const Pedido: Story = {
  render: () => <Workspace views={VIEWS} start={{ domain: "ventas", kind: "pedido" }} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole("button", { name: "Resolver" }));
    await expect(await c.findByText("listo")).toBeVisible();
    await expect(c.getAllByText("PAG/2026/0088")).toHaveLength(2);
    await expect(c.queryByText("Todavía no")).toBeNull();
  },
};
