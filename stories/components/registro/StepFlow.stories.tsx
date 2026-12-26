import {
  Button,
  Callout,
  ChatThread,
  Field,
  NumberInput,
  Select,
  SetupCard,
  StepFlow,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { BANKS } from "../../support/erp-forms";
import { INVOICE_CHANNEL } from "../../support/erp-settings";

/**
 * Context: **una operación en varios pasos, de una sentada.** Un paso a la vista, «Atrás» y
 * «Siguiente», y en el último el botón dice lo que va a pasar. Un paso que no puede seguir
 * dice por qué al lado del botón retenido; al moverse, el foco va al título del paso nuevo y
 * se anuncia «Paso 2 de 3». No dibuja ningún diálogo: adentro del espacio de trabajo el modal
 * es de composer (ver «5 · Plantillas/Procesos/Importar»).
 *
 * No es `Steps`: ése es el trabajo de días, todas las etapas a la vista con su estado. Esto es
 * lo que se termina ahora.
 */
const meta: Meta = {
  title: "3 · Componentes/Registro/Pasos de una sentada",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

/** The frame a host gives it — a composer modal in the product; here, a card of its size. */
function Host({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-(--size-sheet) max-w-2xl flex-col overflow-clip rounded-box border border-line">
      {children}
    </div>
  );
}

const BANK_OPTIONS = BANKS.map((b) => ({ value: b, label: b }));

/** **Registrar una cuenta bancaria**, sin controlar: el flujo lleva solo el paso. El banco
 *  bloquea «Siguiente» hasta que se elige, y lo dice. */
export const TresPasos: Story = {
  name: "Tres pasos · bloqueado dice por qué",
  render: function Render() {
    const [bank, setBank] = useState("");
    const [number, setNumber] = useState("");
    const [outcome, setOutcome] = useState<"open" | "done" | "cancelled">("open");
    if (outcome === "done") {
      return (
        <Callout tone="good" title="Cuenta registrada">
          {`${bank} · ${number}`}
        </Callout>
      );
    }
    if (outcome === "cancelled") return <Callout>No se registró nada.</Callout>;
    return (
      <Host>
        <StepFlow
          onFinish={() => setOutcome("done")}
          onCancel={() => setOutcome("cancelled")}
        >
          <StepFlow.Step
            id="bank"
            title="Banco"
            description="El banco donde está la cuenta."
            blocked={bank === "" ? "Elegí el banco para seguir." : undefined}
          >
            <Field label="Banco">
              <Select value={bank} options={BANK_OPTIONS} onChange={setBank} />
            </Field>
          </StepFlow.Step>
          <StepFlow.Step
            id="number"
            title="Número de cuenta"
            blocked={
              number.trim().length < 6 ? "El número tiene al menos 6 dígitos." : undefined
            }
          >
            <Field label="Número">
              <TextInput value={number} onChange={setNumber} mono spellCheck={false} />
            </Field>
          </StepFlow.Step>
          <StepFlow.Step id="review" title="Revisar" nextLabel="Registrar la cuenta">
            <Callout>{`${bank} · cuenta ${number}`}</Callout>
          </StepFlow.Step>
        </StepFlow>
      </Host>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    /* Where you are and what is left, in words. */
    await expect(canvas.getByText("Paso 1 de 3")).toBeVisible();
    const strip = within(canvas.getByRole("list", { name: "Pasos" }));
    await expect(strip.getByText("Banco").closest("[aria-current]")).toHaveAttribute(
      "aria-current",
      "step",
    );
    /* Blocked: held, and it says why — in sight and as the button's description. A press
       while it holds does nothing. */
    const next = canvas.getByRole("button", { name: "Siguiente" });
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(next);
    await expect(canvas.getByText("Paso 1 de 3")).toBeVisible();
    await expect(next).toHaveAccessibleDescription("Elegí el banco para seguir.");
    await expect(canvas.queryByRole("button", { name: "Atrás" })).toBeNull();

    /* The field's select, not the strip: both say «Banco». */
    await userEvent.click(
      canvas
        .getAllByRole("button", { name: /Banco/ })
        .find((one) => one.getAttribute("aria-haspopup") === "listbox")!,
    );
    await userEvent.click(await page.findByRole("option", { name: "Banco Unión" }));
    await userEvent.click(canvas.getByRole("button", { name: "Siguiente" }));

    /* Moved: the focus is on the new step's heading, and the move is announced. */
    const heading = await canvas.findByRole("heading", { name: "Número de cuenta" });
    await waitFor(() => expect(heading).toHaveFocus());
    await expect(canvas.getByText("Paso 2 de 3: Número de cuenta")).toBeInTheDocument();
    await userEvent.type(canvas.getByRole("textbox", { name: "Número" }), "1020304050");

    /* The keyboard alone: Tab on to «Siguiente» (past «Cancelar» and «Atrás»), Enter. */
    const forward = canvas.getByRole("button", { name: "Siguiente" });
    for (let i = 0; i < 6 && document.activeElement !== forward; i++) await userEvent.tab();
    await expect(forward).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    /* The last step names what happens; a done step goes back to review it. */
    await canvas.findByRole("heading", { name: "Revisar" });
    await userEvent.click(canvas.getByRole("button", { name: /^Banco/ }));
    await expect(await canvas.findByRole("heading", { name: "Banco" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Siguiente" }));
    await userEvent.click(canvas.getByRole("button", { name: "Siguiente" }));
    await userEvent.click(canvas.getByRole("button", { name: "Registrar la cuenta" }));
    await expect(await canvas.findByText("Cuenta registrada")).toBeVisible();
  },
};

/** **Terminando.** Mientras corre, el primario sigue en su lugar con el foco y no toma un
 *  segundo clic; «Atrás», «Cancelar» y los pasos hechos se apagan. */
export const Terminando: Story = {
  name: "Terminando · ocupado",
  render: () => (
    <Host>
      <StepFlow defaultCurrent="review" onFinish={() => {}} onCancel={() => {}} busy>
        <StepFlow.Step id="file" title="Subir el archivo">
          <span />
        </StepFlow.Step>
        <StepFlow.Step id="map" title="Mapear columnas">
          <span />
        </StepFlow.Step>
        <StepFlow.Step id="review" title="Revisar" nextLabel="Importar 6 contactos">
          <Callout tone="good">Se van a crear 6 contactos.</Callout>
        </StepFlow.Step>
      </StepFlow>
    </Host>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Importar 6 contactos" }),
    ).toHaveAttribute("aria-busy", "true");
    await expect(canvas.getByRole("button", { name: "Atrás" })).toBeDisabled();
    await expect(canvas.queryByRole("button", { name: /Subir el archivo/ })).toBeNull();
    await expect(canvas.getByText("Procesando…")).toBeInTheDocument();
  },
};

/** **Un paso que espera un número** — un descuento del 50 %. `NumberInput` responde al salir
 *  del campo, y sale con el mismo clic en «Siguiente»: el botón está retenido, no apagado, así
 *  que ese clic responde el campo Y sigue. Con el botón apagado hacían falta dos clics. */
export const UnNumeroYUnClic: Story = {
  name: "Un número y un clic · el botón retenido no pierde el clic",
  render: function Render() {
    const [percent, setPercent] = useState<number | null>(null);
    return (
      <Host>
        <StepFlow onFinish={() => {}}>
          <StepFlow.Step
            id="discount"
            title="El descuento"
            blocked={
              percent === null || percent <= 0 ? "Escribe cuánto se descuenta." : undefined
            }
          >
            <Field label="Porcentaje">
              <NumberInput value={percent} onChange={setPercent} min={0} max={100} unit="%" />
            </Field>
          </StepFlow.Step>
          <StepFlow.Step id="review" title="Revisar" nextLabel="Descontar">
            <Callout>{`${percent} %`}</Callout>
          </StepFlow.Step>
        </StepFlow>
      </Host>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const next = canvas.getByRole("button", { name: "Siguiente" });
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await expect(next).not.toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox", { name: "Porcentaje" }), "50");
    // Still in the field: it has not answered yet, and the button is still held.
    await expect(next).toHaveAttribute("aria-disabled", "true");
    // ONE click: the field answers on its way out, and the flow goes on.
    await userEvent.click(next);
    await expect(await canvas.findByRole("heading", { name: "Revisar" })).toBeVisible();
    await expect(canvas.getByText("50 %")).toBeInTheDocument();
  },
};

/** **Encender algo, con el resultado a la vista** (`SetupCard`). No es un paso a paso: no hay
 *  nada que llenar, solo algo que empezar. A la izquierda por qué y la única acción; a la
 *  derecha cómo se verá una vez encendido. Angosto, la vista previa va debajo. */
export const EncenderAlgo: Story = {
  render: () => (
    <SetupCard
      step={{ index: 1, total: 2, label: "Conectar Impuestos Nacionales" }}
      title="Facturá sin salir de la venta."
      action={<Button role="primary">Conectar con Impuestos</Button>}
      preview={<ChatThread messages={INVOICE_CHANNEL} label="Canal #facturacion" />}
      caption="Cuando Impuestos observa una factura, el asistente deja lista la corrección."
    >
      <p>
        Cada venta confirmada se factura sola, y la factura le llega al cliente por correo.
      </p>
    </SetupCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByRole("region", { name: "Facturá sin salir de la venta." });
    await expect(
      within(card).getByText("Paso 1 de 2 · Conectar Impuestos Nacionales"),
    ).toBeVisible();
    await expect(within(card).getAllByRole("button")).toHaveLength(1);
  },
};
