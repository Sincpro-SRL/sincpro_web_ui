import {
  Button,
  Copyable,
  DateField,
  Field,
  LineItems,
  NumberInput,
  pointerAttributes,
  SearchField,
  Select,
  Tags,
  TextArea,
  TextInput,
  ToastProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { blankLine, DRAFT_LINES, lineColumns, lineEditor } from "../support/erp-lines";

/**
 * Context: **táctil** — los mismos controles, al tamaño de un dedo. El navegador contesta por
 * el puntero PRINCIPAL, y una caja es un monitor táctil con un mouse enchufado: ahí
 * `pointer: coarse` es falso y quien cobra recibía blancos de 30 px. La aplicación lo puede
 * DECIR: `data-pointer="touch"` en `<html>` o en una zona (`pointerAttributes`). Lo que se
 * dibuja chico —la «×» de un chip, la casilla de una fila— contesta en `--size-target`
 * alrededor: 24 px con mouse (el mínimo de WCAG 2.2), 44 px con el dedo.
 */
const meta: Meta = {
  title: "1 · Fundamentos/Táctil",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

function Sample({ label }: { label: string }) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-3 rounded-box border border-line bg-surface p-4">
      <h3 className="text-meta font-semibold text-ink">{label}</h3>
      <SearchField value="" onChange={() => {}} placeholder="Buscar…" />
      <TextInput aria-label="Nombre" value="Distribuidora Andina" onChange={() => {}} />
      <Tags
        label="Filtros"
        items={[
          { id: "a", label: "Pagada", onRemove: () => {}, removeLabel: "Quitar Pagada" },
          { id: "b", label: "Octubre", onRemove: () => {}, removeLabel: "Quitar Octubre" },
        ]}
      />
      <div className="flex gap-2">
        <Button role="secondary">Cancelar</Button>
        <Button role="primary">Cobrar</Button>
      </div>
    </section>
  );
}

/** **Mouse y dedo, lado a lado.** A la derecha la zona dice `data-pointer="touch"`: los
 *  controles miden 44 px y la «×» de cada chip contesta en 44 × 44 aunque se dibuje chica. */
export const MouseYDedo: Story = {
  name: "Mouse y dedo",
  render: () => (
    <div className="flex max-w-4xl gap-4">
      <div {...pointerAttributes("fine")} className="flex min-w-0 flex-1">
        <Sample label='data-pointer="fine" · mouse' />
      </div>
      <div {...pointerAttributes("touch")} className="flex min-w-0 flex-1">
        <Sample label='data-pointer="touch" · dedo' />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [mouse, finger] = canvas.getAllByRole("button", { name: "Cobrar" });
    await expect(mouse!.getBoundingClientRect().height).toBeLessThan(40);
    await expect(finger!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    /* The «×» is drawn small and answers to 44 × 44 under a finger. */
    const remove = canvas.getAllByRole("button", { name: /Quitar Pagada/ })[1]!;
    const target = getComputedStyle(remove, "::after");
    await expect(Number.parseFloat(target.height)).toBeGreaterThanOrEqual(44);
  },
};

const sinCambios = () => {};

/** What a form asks for, one control of each way of writing. */
function Ficha({ zona }: { zona: string }) {
  return (
    <section aria-label={zona} className="flex min-w-0 flex-1 flex-col gap-3">
      <Field label="Razón social">
        <TextInput value="Distribuidora Andina" onChange={sinCambios} />
      </Field>
      <Field label="Plazo de pago">
        <Select
          value="30"
          options={[{ value: "30", label: "30 días" }]}
          onChange={sinCambios}
        />
      </Field>
      <Field label="Límite de crédito">
        <NumberInput value={25000} onChange={sinCambios} />
      </Field>
      <Field label="Vence">
        <DateField value="2026-10-31" onChange={sinCambios} />
      </Field>
      <Field label="Notas">
        <TextArea value="Entregar por la mañana" onChange={sinCambios} />
      </Field>
    </section>
  );
}

const letra = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize);

/** **Lo que se escribe, con letra de 16 px.** El Safari de un iPhone agranda la página solo para
 *  llegar a un campo de letra más chica, y la deja agrandada: el formulario se iba de costado en
 *  cada campo. Con el mouse, la letra de siempre. */
export const LoQueSeEscribe: Story = {
  name: "Lo que se escribe",
  render: () => (
    <div className="flex max-w-4xl gap-6">
      <div {...pointerAttributes("fine")} className="flex min-w-0 flex-1">
        <Ficha zona="Con el mouse" />
      </div>
      <div {...pointerAttributes("touch")} className="flex min-w-0 flex-1">
        <Ficha zona="Con el dedo" />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const zona = (name: string) =>
      within(within(canvasElement).getByRole("region", { name }));
    const campos = (name: string) => [
      ...zona(name).getAllByRole("textbox"),
      ...zona(name).getAllByRole("spinbutton"),
      zona(name).getByRole("button", { name: /30 días/ }),
    ];
    for (const campo of campos("Con el dedo"))
      await expect(letra(campo)).toBeGreaterThanOrEqual(16);
    for (const campo of campos("Con el mouse")) await expect(letra(campo)).toBeLessThan(16);
  },
};

/** An invoice under a finger: its number to copy, and its lines — opened whole in an editor, or
 *  written in the row. */
function FacturaConElDedo({ enLaFila = false }: { enLaFila?: boolean }) {
  return (
    <ToastProvider>
      <div {...pointerAttributes("touch")} className="flex flex-col gap-4">
        <Copyable value="FAC-2026-0148" />
        <LineItems
          lines={DRAFT_LINES.slice(0, 2)}
          getLineId={(line) => line.id}
          lineLabel={(line) => line.product}
          newLine={blankLine}
          onAdd={sinCambios}
          onChange={sinCambios}
          onRemove={sinCambios}
          columns={lineColumns({ productInCell: enLaFila })}
          {...(enLaFila ? { adding: "inline" } : { editor: lineEditor })}
        />
      </div>
    </ToastProvider>
  );
}

async function todoALaVista(canvasElement: HTMLElement, nombres: RegExp, cuantos: number) {
  const botones = within(canvasElement).getAllByRole("button", { name: nombres });
  await expect(botones).toHaveLength(cuantos);
  for (const boton of botones) await expect(boton).toBeVisible();
}

/** **Con el dedo no hay por dónde pasar por encima.** Copiar un código, abrir un renglón o
 *  quitarlo se ven sin tocar nada: invisibles, contestaban igual a quien apoyaba el dedo ahí. */
export const LoQueElMouseDescubre: Story = {
  name: "Lo que el mouse descubre",
  render: () => <FacturaConElDedo />,
  play: ({ canvasElement }) =>
    todoALaVista(canvasElement, /Copiar|Editar la línea|Quitar la línea/, 5),
};

/** Los renglones que se escriben en la fila, igual: cada uno con su papelera a la vista. */
export const LosRenglonesEnLaFila: Story = {
  name: "Los renglones en la fila",
  render: () => <FacturaConElDedo enLaFila />,
  play: ({ canvasElement }) => todoALaVista(canvasElement, /Copiar|Quitar la línea/, 3),
};
