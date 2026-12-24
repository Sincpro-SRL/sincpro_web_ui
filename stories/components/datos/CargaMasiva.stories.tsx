import { type BulkApplied, BulkLoad, pastedGrid, ToastProvider } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  PASTED_PRICES,
  type Service,
  SERVICE_FIELDS,
  SERVICES,
} from "../../support/erp-stages";

const meta: Meta = {
  title: "3 · Componentes/Datos/Carga masiva · pegar, corregir, revisar",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Muchos registros desde una planilla. Una fila mal espera y las demás siguen; la celda se corrige en su lugar, al lado de por qué está mal; y nada se aplica antes de ver cada cambio con su antes y su después. La lectura es una función pura (`planOf`), probada sin navegador.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function Prices({ grid }: { grid?: readonly (readonly string[])[] }) {
  const [services, setServices] = useState(SERVICES);
  return (
    <ToastProvider>
      <div className="flex flex-col gap-3">
        <BulkLoad<Service>
          fields={SERVICE_FIELDS}
          keyField="code"
          records={services}
          nameOf={(one) => one.name}
          grid={grid}
          onApply={(rows) => {
            const before = services;
            setServices((now) =>
              rows.reduce((all, row) => {
                const next = {
                  code: row.key,
                  name: String(row.cells["name"]?.value ?? row.record?.name),
                  price: Number(row.cells["price"]?.value ?? row.record?.price),
                };
                return row.record === undefined
                  ? [...all, next]
                  : all.map((one) => (one.code === row.key ? next : one));
              }, now),
            );
            return { undo: () => setServices(before) };
          }}
        />
        <output aria-label="Precios" className="text-meta text-muted">
          {services.map((one) => `${one.code} ${one.price}`).join(" · ")}
        </output>
      </div>
    </ToastProvider>
  );
}

/** El recorrido entero: pegar, corregir «5OO», aplicar y deshacer. */
export const PegarYCorregir: Story = {
  render: () => <Prices />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const page = within(document.body);
    await userEvent.click(c.getByRole("textbox", { name: "Pegar desde una planilla" }));
    await userEvent.paste(PASTED_PRICES);
    /* Three can go on and one waits: the one without changes is not offered. */
    await expect(await c.findByRole("button", { name: "Aplicar 3 cambios" })).toBeEnabled();
    const wrong = c.getByRole("textbox", { name: "Precio, fila 3" });
    await expect(wrong).toHaveAccessibleDescription("No es un número");
    /* Corrected in its place, it joins the review on its own. */
    await userEvent.clear(wrong);
    await userEvent.type(wrong, "520{Enter}");
    /* The focus did not fall to the page with the input that went away. */
    await expect(document.activeElement).not.toBe(document.body);
    await userEvent.click(await c.findByRole("button", { name: "Aplicar 4 cambios" }));
    const prices = c.getByLabelText("Precios");
    await waitFor(() => expect(prices).toHaveTextContent("SRV-003 520"));
    await expect(prices).toHaveTextContent("SRV-009 2800");
    await userEvent.click(await page.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(prices).toHaveTextContent("SRV-003 500"));
    /* Undone, the sheet is back as it was corrected: nothing to type again. */
    await expect(c.getByRole("button", { name: "Aplicar 4 cambios" })).toBeEnabled();
  },
};

/** Un archivo ya leído entra por la misma puerta. Lo aplicado se va; lo que está mal se queda. */
export const DesdeUnArchivo: Story = {
  render: () => <Prices grid={FILE} />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Aplicar 3 cambios" }));
    await expect(await c.findByRole("textbox", { name: "Precio, fila 3" })).toBeVisible();
    await expect(c.queryByText("SRV-009")).toBeNull();
  },
};
const FILE = pastedGrid(PASTED_PRICES);

function Server({ answer }: { answer: () => Promise<BulkApplied> }) {
  return (
    <BulkLoad<Service>
      fields={SERVICE_FIELDS}
      keyField="code"
      records={SERVICES}
      nameOf={(one) => one.name}
      grid={FILE}
      onApply={answer}
    />
  );
}

const later = () => new Promise((done) => setTimeout(done, 150));

/** El servidor tiene la última palabra: lo que rechaza no sale de la planilla. Si es por un campo,
 *  la celda se corrige; si es por la fila entera, queda lista para volver a enviarla. */
export const LoQueElServidorRechaza: Story = {
  render: () => (
    <Server
      answer={async () => {
        await later();
        return {
          refused: [
            { index: 0, field: "price", message: "Supera el precio máximo" },
            { index: 1, message: "La lista de precios está cerrada" },
          ],
        };
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const apply = c.getByRole("button", { name: "Aplicar 3 cambios" });
    await userEvent.click(apply);
    /* On its way: nothing left the sheet, and it is not sent twice. */
    await expect(apply).toHaveAttribute("aria-busy", "true");
    await expect(c.getByRole("textbox", { name: "Precio, fila 3" })).toBeDisabled();
    const refused = await c.findByRole("textbox", { name: "Precio, fila 1" });
    await expect(refused).toHaveAccessibleDescription("Supera el precio máximo");
    await expect(c.getByText("La lista de precios está cerrada")).toBeVisible();
    await expect(c.getByRole("button", { name: "Aplicar 1 cambio" })).toBeEnabled();
    await userEvent.clear(refused);
    await userEvent.type(refused, "361{Enter}");
    await expect(await c.findByRole("button", { name: "Aplicar 2 cambios" })).toBeEnabled();
  },
};

/** Si no se pudo guardar, ninguna fila se pierde y se puede volver a intentar. */
export const NoSePudoGuardar: Story = {
  render: () => (
    <Server
      answer={async () => {
        await later();
        throw new Error("sin conexión");
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Aplicar 3 cambios" }));
    await expect(await c.findByText(/No se pudo guardar/)).toBeVisible();
    await expect(c.getByRole("button", { name: "Aplicar 3 cambios" })).toBeEnabled();
  },
};
