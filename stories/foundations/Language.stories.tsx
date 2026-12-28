import {
  Button,
  DataTable,
  DatePicker,
  EditableTable,
  ENGLISH_COPY,
  Field,
  installCopy,
  Pagination,
  SPANISH_COPY,
  UiCopyProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * Context: **el idioma es un dato.** Ningún componente tiene texto escrito: todo sale de una
 * tabla de copia, y la tabla decide también el locale — el orden día/mes de una fecha, el
 * separador de miles, el primer día de la semana. `UiCopyProvider` la cambia para un árbol;
 * `installCopy` la instala para toda la app.
 */
const meta: Meta = {
  title: "1 · Fundamentos/Idioma",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

function Screen() {
  const [date, setDate] = useState<string | null>("2026-10-30");
  return (
    <div className="flex flex-col gap-3 rounded-box border border-line bg-surface p-4">
      <Field label="Fecha / Date">
        <DatePicker value={date} onChange={setDate} />
      </Field>
      <Pagination from={1} to={80} total={12480} pageSize={80} onNext={() => {}} />
    </div>
  );
}

/** **La misma pantalla en dos idiomas.** Mirá el orden de la fecha y el separador de miles. */
export const DosIdiomas: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      <section className="flex flex-col gap-2">
        <h2 className="text-micro font-medium text-muted">es-BO</h2>
        <UiCopyProvider copy={SPANISH_COPY}>
          <Screen />
        </UiCopyProvider>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-micro font-medium text-muted">en-US</h2>
        <UiCopyProvider copy={ENGLISH_COPY}>
          <Screen />
        </UiCopyProvider>
      </section>
    </div>
  ),
};

type Producto = { id: string; nombre: string; activo: boolean };
const PRODUCTOS: Producto[] = [
  { id: "p1", nombre: "Impresora térmica", activo: true },
  { id: "p2", nombre: "Lector de código", activo: false },
];

/**
 * **Cambiar de idioma con la pantalla puesta.** Un menú de idioma instala la otra tabla y dibuja
 * de nuevo: cambia todo lo que el sistema escribe, también lo que dice cada fila — que se dibuja
 * de nuevo solo si dice otra cosa, y acá la dice.
 */
export const ConLaPantallaPuesta: Story = {
  beforeEach: () => () => {
    installCopy(SPANISH_COPY);
  },
  render: function Render() {
    const [, draw] = useState(0);
    return (
      <div className="flex max-w-4xl flex-col gap-4">
        <Button
          role="secondary"
          size="sm"
          onClick={() => {
            installCopy(ENGLISH_COPY);
            draw((times) => times + 1);
          }}
        >
          English
        </Button>
        <DataTable<Producto>
          data={PRODUCTOS}
          columns={[
            { id: "nombre", header: "producto", value: (row) => row.nombre },
            { id: "activo", header: "activo", value: (row) => row.activo },
          ]}
          getRowId={(row) => row.id}
        />
        <EditableTable<Producto>
          rows={PRODUCTOS}
          columns={[{ id: "nombre", header: "producto", render: (row) => row.nombre }]}
          getRowId={(row) => row.id}
          onRemove={() => {}}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const removers = (name: string) => canvas.getAllByRole("button", { name });
    await expect(canvas.getByText("sí")).toBeVisible();
    await expect(removers("quitar")).toHaveLength(2);
    await userEvent.click(canvas.getByRole("button", { name: "English" }));
    await expect(await canvas.findByText("yes")).toBeVisible();
    await expect(removers("Remove the line")).toHaveLength(2);
  },
};
