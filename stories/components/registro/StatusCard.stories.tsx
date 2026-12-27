import { Button, StatusCard } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

/**
 * **El estado como pieza**: qué es, quién lo puso y cuándo, y qué sigue. Una verificación
 * escrita como formulario —«Revisado por», «Revisado el»— esconde su respuesta; acá la
 * respuesta es lo primero que se lee.
 *
 * Todo menos la palabra es opcional, así que se compone donde haga falta: en la ficha de un
 * pago, en un pedido, en el portal. Un `Tag` es el mismo estado en una línea; `StatusBar`, el
 * camino entero.
 */
const meta = {
  title: "3 · Componentes/Registro/Tarjeta de estado",
  component: StatusCard,
  parameters: { layout: "padded" },
} satisfies Meta<typeof StatusCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** **Aprobado**, con quién, cuándo, cuánto y su recibo. */
export const Aprobado: Story = {
  args: {
    title: "Verificación",
    label: "Aprobado",
    tone: "good",
    by: "Ana Gutiérrez",
    at: "27/12/2026 11:45",
    figure: "Bs 50,00",
    facts: [
      { label: "Medio de pago", value: "Efectivo" },
      { label: "Recibo", value: "N.º 0010" },
    ],
  },
  play: async ({ canvasElement }) => {
    const tarjeta = within(canvasElement).getByRole("group", {
      name: "Verificación: Aprobado",
    });
    await expect(tarjeta.textContent).toContain("Ana Gutiérrez");
    await expect(within(tarjeta).getByText("Recibo").tagName).toBe("DT");
  },
};

/** **Los tres estados de una revisión**, uno al lado del otro. */
export const EstadosDeUnaRevision: Story = {
  name: "Los estados de una revisión",
  args: { label: "" },
  render: () => (
    <div className="grid gap-4 lg:grid-cols-3">
      <StatusCard
        title="Verificación"
        label="Por revisar"
        tone="warn"
        at="Enviado el 26/12/2026"
        figure="Bs 25,00"
        action={
          <>
            <Button role="primary">Aprobar</Button>
            <Button>Rechazar</Button>
          </>
        }
      />
      <StatusCard
        title="Verificación"
        label="Aprobado"
        tone="good"
        by="Ana Gutiérrez"
        at="27/12/2026 11:45"
        figure="Bs 25,00"
      />
      <StatusCard
        title="Verificación"
        label="Rechazado"
        tone="bad"
        by="Ana Gutiérrez"
        at="27/12/2026 11:50"
        figure="Bs 25,00"
        detail="El comprobante no es de este mes: envía el de diciembre."
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const tonos = [...canvasElement.querySelectorAll("[data-ui='status-card']")].map((una) =>
      una.getAttribute("data-tone"),
    );
    await expect(tonos).toEqual(["warn", "good", "bad"]);
  },
};

/** **En el teléfono**: la cifra se queda en la primera línea y los datos van de a dos. */
export const EnElTelefono: Story = {
  ...Aprobado,
  name: "En el teléfono",
  globals: { viewport: { value: "telefono", isRotated: false } },
  play: async ({ canvasElement }) => {
    const alto = (ui: string) =>
      canvasElement.querySelector(`[data-ui='status-card.${ui}']`)!.getBoundingClientRect();
    await expect(alto("figure").top).toBeLessThan(alto("label").bottom);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
};
