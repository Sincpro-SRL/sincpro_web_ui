import {
  Button,
  Dialog,
  DirtyActions,
  EditableTable,
  type EditColumn,
  Field,
  KeyboardShortcuts,
  NumberInput,
  Pager,
  ShortcutScope,
  TextInput,
  useShortcuts,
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

const guardados = fn();
const pasados = fn();

/** Un registro con su nota: lo que se aprieta escribiéndola es de él. */
function Ficha({ nombre }: { nombre: string }) {
  const [nota, setNota] = useState("");
  const [abierta, setAbierta] = useState(false);
  return (
    <section aria-label={nombre} className="flex min-w-72 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Pager index={2} total={8} onPrev={fn()} onNext={() => pasados(nombre)} />
        <DirtyActions onSave={() => guardados(nombre)} onDiscard={fn()} />
      </div>
      <Field label={`Nota de ${nombre}`}>
        <TextInput value={nota} onChange={setNota} />
      </Field>
      <div>
        <Button size="sm" onClick={() => setAbierta(true)}>
          Datos de {nombre}
        </Button>
      </div>
      <Dialog open={abierta} onClose={() => setAbierta(false)} title={`Datos de ${nombre}`}>
        <Field label="Teléfono">
          <TextInput value="" onChange={fn()} />
        </Field>
      </Dialog>
    </section>
  );
}

/** Dos registros a la vez, cada uno en su lugar (`ShortcutScope`), y el marco alrededor. */
function DosALaVez() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-8">
        <ShortcutScope>
          <Ficha nombre="la factura" />
        </ShortcutScope>
        <ShortcutScope>
          <Ficha nombre="el cliente" />
        </ShortcutScope>
      </div>
      <KeyboardShortcuts />
    </div>
  );
}

/**
 * **La tecla es de donde se está escribiendo.** Con dos registros en pantalla respondía siempre el
 * último que se abrió: ⌘S escribiendo en la factura guardaba el cliente. Cada lugar va en un
 * `ShortcutScope`.
 */
export const DondeSeEstaEscribiendo: Story = {
  name: "Donde se está escribiendo",
  tags: ["!screen"],
  render: () => <DosALaVez />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    guardados.mockClear();
    await userEvent.click(canvas.getByRole("textbox", { name: "Nota de la factura" }));
    await userEvent.keyboard(`{${MANDO}>}s{/${MANDO}}`);
    await expect(guardados.mock.calls).toEqual([["la factura"]]);
    await userEvent.click(canvas.getByRole("textbox", { name: "Nota de el cliente" }));
    await userEvent.keyboard(`{${MANDO}>}s{/${MANDO}}`);
    await expect(guardados.mock.calls).toEqual([["la factura"], ["el cliente"]]);
  },
};

/** Un listado al lado de un registro que imprime con ⌘P, y cuál de los dos se está mirando. */
function ConUnVecino() {
  const [actual, setActual] = useState<"listado" | "remito">("listado");
  return (
    <div className="flex flex-wrap gap-8">
      <ShortcutScope current={actual === "listado"}>
        <Listado onMirar={() => setActual("remito")} />
      </ShortcutScope>
      <ShortcutScope current={actual === "remito"}>
        <Remito />
      </ShortcutScope>
    </div>
  );
}

function Listado({ onMirar }: { onMirar: () => void }) {
  useShortcuts([{ keys: "Alt+N", run: () => pasados("el listado") }]);
  return (
    <section aria-label="Listado" className="flex min-w-72 flex-1 flex-col items-start gap-4">
      <Button onClick={onMirar}>Mirar el remito</Button>
    </section>
  );
}

function Remito() {
  useShortcuts([
    { keys: "Mod+P", run: () => pasados("el remito, impreso") },
    { keys: "Alt+N", run: () => pasados("el remito") },
  ]);
  return (
    <section aria-label="Remito" className="min-w-72 flex-1 text-body">
      Remito 0418
    </section>
  );
}

/**
 * **Con el cursor en ningún lado, la tecla es de lo que se está mirando** (`current`): respondía el
 * último que se dibujó. Y la que un vecino tiene ocupada sigue siendo del navegador: Ctrl+P en el
 * listado no hacía nada, porque el remito de al lado la usa para imprimirse.
 */
export const LoQueSeEstaMirando: Story = {
  name: "Lo que se está mirando",
  tags: ["!screen"],
  render: () => <ConUnVecino />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    pasados.mockClear();
    // La impresión del navegador se atiende acá: se la espera, y no se la abre.
    const delNavegador: string[] = [];
    const escucha = (event: KeyboardEvent) => {
      if (!event.defaultPrevented) delNavegador.push(event.key.toLowerCase());
      event.preventDefault();
    };
    const mirar = canvas.getByRole("button", { name: "Mirar el remito" });
    const enNingunLado = () => (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await expect(pasados.mock.calls).toEqual([["el listado"]]);
    window.addEventListener("keydown", escucha);
    try {
      mirar.focus();
      await userEvent.keyboard(`{${MANDO}>}p{/${MANDO}}`);
    } finally {
      window.removeEventListener("keydown", escucha);
    }
    await expect(delNavegador).toContain("p");
    await expect(pasados.mock.calls).toEqual([["el listado"]]);
    await userEvent.click(mirar);
    enNingunLado();
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await userEvent.keyboard(`{${MANDO}>}p{/${MANDO}}`);
    await expect(pasados.mock.calls).toEqual([
      ["el listado"],
      ["el remito"],
      ["el remito, impreso"],
    ]);
  },
};

/**
 * **Con una ventana encima, lo de abajo no responde.** Alt+N con una foto abierta cambiaba el
 * registro que no se veía, y ⌘S guardaba a medias. Tampoco responde el navegador, que ofrecería
 * guardar la página. «?» sí: es de la aplicación (`everywhere`).
 */
export const ConUnaVentanaEncima: Story = {
  name: "Con una ventana encima",
  tags: ["!screen"],
  render: () => <DosALaVez />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    guardados.mockClear();
    pasados.mockClear();
    const delNavegador: boolean[] = [];
    const escucha = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "s") delNavegador.push(!event.defaultPrevented);
    };
    await userEvent.click(canvas.getByRole("button", { name: "Datos de la factura" }));
    const ventana = await pagina.findByRole("dialog", { name: "Datos de la factura" });
    await waitFor(() => expect(ventana).toBeVisible());
    window.addEventListener("keydown", escucha);
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await userEvent.keyboard(`{${MANDO}>}s{/${MANDO}}`);
    await userEvent.click(within(ventana).getByRole("textbox", { name: "Teléfono" }));
    await userEvent.keyboard(`{${MANDO}>}s{/${MANDO}}`);
    window.removeEventListener("keydown", escucha);
    await expect(pasados).not.toHaveBeenCalled();
    await expect(guardados).not.toHaveBeenCalled();
    await expect(delNavegador).toEqual([false, false]);
    // La lista de teclas se abre igual, y no ofrece las de abajo.
    await userEvent.keyboard(`{${MANDO}>}/{/${MANDO}}`);
    const teclas = await pagina.findByRole("dialog", { name: "Atajos de teclado" });
    await waitFor(() => expect(teclas).toBeVisible());
    await expect(loQueDice(teclas)).toEqual([["Atajos de teclado", "Ver los atajos"]]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(teclas).not.toBeInTheDocument());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
    // Cerrada, vuelven a responder.
    await userEvent.keyboard("{Alt>}n{/Alt}");
    await expect(pasados.mock.calls).toEqual([["la factura"]]);
  },
};
