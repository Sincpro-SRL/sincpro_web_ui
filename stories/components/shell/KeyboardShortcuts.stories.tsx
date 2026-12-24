import {
  Button,
  DirtyActions,
  EditableTable,
  type EditColumn,
  Field,
  KeyboardShortcuts,
  NumberInput,
  Pager,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

const meta: Meta<typeof KeyboardShortcuts> = {
  title: "3 · Componentes/Shell/Atajos de teclado",
  component: KeyboardShortcuts,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Quien carga cuarenta facturas por día trabaja con el teclado, y las teclas se descubrían por casualidad. Con **«?»** —o Ctrl+/ mientras se escribe— la pantalla dice **cuáles funcionan ahí**. No es una página de ayuda que envejece: se arma con lo que está registrado en ese momento (`useShortcuts` con `label`, las acciones del registro, y lo que una tabla o una foto dice que atiende con `useShortcutGroup`). Lo que está apagado no figura, y mientras se lee, lo que se aprieta no llega a la pantalla de atrás.",
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof KeyboardShortcuts>;

type Linea = { id: string; detalle: string; cantidad: number };
const LINEAS: Linea[] = [
  { id: "a", detalle: "Cemento gris 50 kg", cantidad: 12 },
  { id: "b", detalle: "Fierro corrugado 12 mm", cantidad: 40 },
];
const COLUMNAS: EditColumn<Linea>[] = [
  { id: "detalle", header: "Detalle", render: (linea) => linea.detalle },
  {
    id: "cantidad",
    header: "Cantidad",
    numeric: true,
    render: (linea) => linea.cantidad,
    edit: (linea, cambiar) => (
      <NumberInput
        aria-label="Cantidad"
        value={linea.cantidad}
        onChange={(cantidad) =>
          cambiar({ ...linea, cantidad: cantidad === "" ? 0 : cantidad })
        }
      />
    ),
    fill: (linea, arriba) => ({ ...linea, cantidad: arriba.cantidad }),
  },
];

/** La tecla de mando de este teclado, como la lee el componente. */
const MANDO = /mac/i.test(navigator.platform) ? "Meta" : "Control";

const siguiente = fn();
const guardar = fn();

function Compra({ conTabla = true }: { conTabla?: boolean }) {
  const [lineas, setLineas] = useState(LINEAS);
  const [nota, setNota] = useState("");
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <Pager index={1} total={8} onPrev={fn()} onNext={siguiente} />
        <div className="flex items-center gap-2">
          <Button role="ghost" size="sm" onClick={() => setAbierta(true)}>
            Atajos de teclado
          </Button>
          <DirtyActions onSave={guardar} onDiscard={fn()} />
        </div>
      </div>
      <Field label="Nota">
        <TextInput value={nota} onChange={setNota} />
      </Field>
      {conTabla ? (
        <EditableTable
          rows={lineas}
          getRowId={(linea) => linea.id}
          columns={COLUMNAS}
          onChange={(id, linea) =>
            setLineas((todas) => todas.map((una) => (una.id === id ? linea : una)))
          }
        />
      ) : null}
      <KeyboardShortcuts
        open={abierta}
        onClose={() => setAbierta(false)}
        groups={[
          { title: "En todos lados", shortcuts: [{ label: "Buscar", keys: "Mod+K" }] },
        ]}
      />
    </div>
  );
}

/** Lo que dice la ventana: cada grupo con sus renglones. */
const loQueDice = (ventana: HTMLElement) =>
  within(ventana)
    .getAllByRole("region")
    .map((grupo) => [
      within(grupo).getByRole("heading").textContent,
      ...within(grupo)
        .getAllByRole("term")
        .map((uno) => uno.textContent),
    ]);

export const LosDeEstaPantalla: Story = {
  render: () => <Compra />,
  play: async ({ canvasElement }) => {
    const pagina = within(canvasElement.ownerDocument.body);
    const ventana = () => pagina.queryByRole("dialog", { name: "Atajos de teclado" });
    siguiente.mockClear();
    await userEvent.keyboard("{Shift>}?{/Shift}");
    await waitFor(() => expect(ventana()).toBeVisible());
    // «Anterior» no está: en el primero no hace nada.
    await expect(loQueDice(ventana()!)).toEqual([
      ["En esta pantalla", "Guardar", "Siguiente"],
      [
        "En una tabla que se escribe",
        "Escribir en la fila",
        "Ir a la celda siguiente",
        "Terminar la fila",
        "Dejar la fila como estaba",
        "Repetir el valor de arriba",
      ],
      ["En todos lados", "Buscar"],
      ["Atajos de teclado", "Ver los atajos"],
    ]);
    // Se está leyendo: apretar una no mueve lo de atrás.
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await expect(siguiente).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(ventana()).toBeNull());
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await expect(siguiente).toHaveBeenCalledOnce();
  },
};

export const UnSignoDePreguntaEscrito: Story = {
  render: () => <Compra />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    const nota = canvas.getByRole("textbox", { name: "Nota" });
    // Un signo de pregunta escrito es un signo de pregunta.
    await userEvent.type(nota, "¿llega el lunes?");
    await expect(nota).toHaveValue("¿llega el lunes?");
    await expect(pagina.queryByRole("dialog")).toBeNull();
  },
};

export const SinSoltarElCampo: Story = {
  render: () => <Compra />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    const nota = canvas.getByRole("textbox", { name: "Nota" });
    await userEvent.click(nota);
    await userEvent.keyboard(`{${MANDO}>}/{/${MANDO}}`);
    const ventana = await pagina.findByRole("dialog", { name: "Atajos de teclado" });
    await waitFor(() => expect(ventana).toBeVisible());
    await expect(ventana).toHaveTextContent("Repetir el valor de arriba");
    await userEvent.click(within(ventana).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
    // Vuelve a lo que se estaba escribiendo.
    await waitFor(() => expect(nota).toHaveFocus());
  },
};

export const DesdeUnMenu: Story = {
  render: () => <Compra conTabla={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Atajos de teclado" }));
    const ventana = await pagina.findByRole("dialog", { name: "Atajos de teclado" });
    // Sin tabla en la pantalla, sus teclas no se ofrecen.
    await expect(loQueDice(ventana)[0]).toEqual(["En esta pantalla", "Guardar", "Siguiente"]);
    await expect(within(ventana).queryByText("En una tabla que se escribe")).toBeNull();
    await userEvent.click(within(ventana).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
  },
};
