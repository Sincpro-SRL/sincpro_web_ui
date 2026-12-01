import {
  CheckField,
  Field,
  FormSection,
  FormStyleProvider,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * Context: **un sí/no cuya frase ES su nombre**, como fila de un formulario. En
 * `FormSection columns` la casilla queda a la altura de los CONTROLES vecinos, no de sus
 * etiquetas; en el estilo «settings» es la fila de ese estilo: la frase y su ayuda a la
 * izquierda, el interruptor a la derecha.
 */
const meta: Meta = {
  title: "2 · Primitivas/Campos/Sí o no en una fila",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

function EnColumnas() {
  const [mail, setMail] = useState("lucia@club.bo");
  const [news, setNews] = useState(true);
  return (
    <FormSection title="contacto" columns={2}>
      <Field label="Correo">
        <TextInput value={mail} onChange={setMail} />
      </Field>
      <CheckField
        label="Recibir el boletín por correo"
        hint="Una vez al mes."
        checked={news}
        onChange={setNews}
      />
    </FormSection>
  );
}

/** **En dos columnas**: la casilla alineada con el campo de al lado. */
export const EnDosColumnas: Story = {
  name: "En dos columnas",
  render: () => <EnColumnas />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("checkbox", { name: "Recibir el boletín por correo" });
    await expect(box).toBeChecked();
    await userEvent.click(box);
    await expect(box).not.toBeChecked();
  },
};

function Ajustes() {
  const [on, setOn] = useState(false);
  return (
    <FormStyleProvider value="settings">
      <FormSection title="Notificaciones" hint="Cómo te avisamos.">
        <CheckField
          label="Avisos de cuotas por correo"
          hint="Te escribimos tres días antes del vencimiento."
          checked={on}
          onChange={setOn}
        />
      </FormSection>
    </FormStyleProvider>
  );
}

/** **En el estilo «settings»**: la frase a la izquierda, el interruptor a la derecha. */
export const EnAjustes: Story = {
  name: "En ajustes",
  render: () => <Ajustes />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("switch", { name: "Avisos de cuotas por correo" });
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(toggle).toBeChecked();
  },
};
