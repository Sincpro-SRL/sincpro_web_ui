import {
  Button,
  Field,
  FormList,
  FormProblems,
  FormSection,
  goToField,
  Select,
  Tag,
  TextInput,
  ToastProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, spyOn, userEvent, waitFor, within } from "storybook/test";

/**
 * **Un formulario que se repite dentro de otro**: los contactos de un cliente, las direcciones
 * de entrega, las condiciones de un contrato. Las líneas de un documento van en una tabla
 * (`LineItems`): son muchas y cortas. Estas son pocas y cada una tiene sus propios campos.
 *
 * Cada una se pliega a su nombre. Agregar abre la nueva con el cursor adentro; quitar **se
 * deshace, no se pregunta**. `min` y `max` dicen cuántas puede haber, y `sortable` deja cambiar
 * el orden cuando el orden significa algo.
 *
 * `FormProblems` va encima: junta lo que hay que corregir y cada frase **lleva a su campo**
 * (`goToField`), aunque esté plegado.
 */
const meta = {
  title: "3 · Componentes/Registro/Formularios que se repiten",
  component: FormList,
  parameters: { layout: "padded" },
} satisfies Meta<typeof FormList>;
export default meta;
type Story = StoryObj;

type Contacto = { key: string; nombre: string; cargo: string; correo: string };
const CONTACTOS: Contacto[] = [
  { key: "a", nombre: "Rosa Quispe", cargo: "compras", correo: "rosa@ejemplo.bo" },
  { key: "b", nombre: "Iván Mamani", cargo: "pagos", correo: "ivan@ejemplo.bo" },
];
const CARGOS = [
  { value: "compras", label: "Compras" },
  { value: "pagos", label: "Pagos" },
  { value: "deposito", label: "Depósito" },
];
const cargoDe = (id: string) => CARGOS.find((cargo) => cargo.value === id)?.label ?? "";

function Campos({
  contacto,
  set,
  error,
}: {
  contacto: Contacto;
  set: (contacto: Contacto) => void;
  error?: string;
}) {
  return (
    <FormSection columns={2}>
      <Field label="Nombre">
        <TextInput
          value={contacto.nombre}
          onChange={(nombre) => set({ ...contacto, nombre })}
        />
      </Field>
      <Field label="Cargo">
        <Select
          value={contacto.cargo}
          onChange={(cargo) => set({ ...contacto, cargo })}
          options={CARGOS}
        />
      </Field>
      <Field label="Correo" name={`contactos/${contacto.key}/correo`} error={error}>
        <TextInput
          value={contacto.correo}
          onChange={(correo) => set({ ...contacto, correo })}
        />
      </Field>
    </FormSection>
  );
}

const alCambiar = fn();

/** **Los contactos de un cliente**: agregar, ordenar, plegar y quitar con «Deshacer». */
export const Contactos: Story = {
  render: function Render() {
    const [contactos, setContactos] = useState<readonly Contacto[]>(CONTACTOS);
    const nuevos = useRef(0);
    return (
      <ToastProvider>
        <div className="max-w-2xl rounded-box border border-line bg-surface p-4">
          <FormList
            label="Contactos"
            items={contactos}
            keyOf={(contacto) => contacto.key}
            onChange={(cambiados) => {
              alCambiar(cambiados.map((contacto) => contacto.nombre));
              setContactos(cambiados);
            }}
            newItem={() => ({
              key: `nuevo-${String((nuevos.current += 1))}`,
              nombre: "",
              cargo: "",
              correo: "",
            })}
            addLabel="Agregar un contacto"
            titleOf={(contacto) => contacto.nombre}
            detailOf={(contacto) => cargoDe(contacto.cargo)}
            max={3}
            sortable
          >
            {(contacto, set) => <Campos contacto={contacto} set={set} />}
          </FormList>
        </div>
      </ToastProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    alCambiar.mockClear();
    const nombres = () =>
      canvas.getAllByRole("listitem").map((uno) => uno.querySelector("button")!.innerText);

    /* Agregar abre la nueva, con el cursor en su primer campo, y se llama como se escribe. */
    await userEvent.click(canvas.getByRole("button", { name: "Agregar un contacto" }));
    await waitFor(() =>
      expect(canvas.getAllByRole("textbox", { name: "Nombre" })[2]).toHaveFocus(),
    );
    await expect(canvas.getByRole("button", { name: "Número 3" })).toBeVisible();
    await userEvent.keyboard("Elena Flores");
    await expect(canvas.getByRole("button", { name: "Elena Flores" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Agregar un contacto" })).toBeDisabled();

    /* Subirla deja el foco en su botón: se aprieta otra vez y sube otra vez. */
    await userEvent.click(canvas.getByRole("button", { name: "Subir Elena Flores" }));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(nombres()[0]).toContain("Elena Flores"));
    /* Ya está primera: el foco pasa al botón que queda, no se pierde. */
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Bajar Elena Flores" })).toHaveFocus(),
    );

    /* Plegar no pierde lo escrito. */
    const cabecera = canvas.getByRole("button", { name: "Elena Flores" });
    await userEvent.click(cabecera);
    await expect(cabecera).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getAllByRole("textbox", { name: "Nombre" })).toHaveLength(2);

    /* Quitar se deshace: vuelve al lugar donde estaba, con lo que se cambió mientras tanto. */
    await userEvent.click(canvas.getByRole("button", { name: "Quitar Rosa Quispe" }));
    await expect(canvas.queryByRole("button", { name: /^Rosa Quispe/ })).toBeNull();
    const ivan = canvas.getByRole("textbox", { name: "Nombre" });
    await userEvent.type(ivan, " Condori");
    await userEvent.click(
      await within(document.body).findByRole("button", { name: "Deshacer" }),
    );
    await waitFor(() =>
      expect(alCambiar).toHaveBeenLastCalledWith([
        "Elena Flores",
        "Rosa Quispe",
        "Iván Mamani Condori",
      ]),
    );
  },
};

const CUATRO: Contacto[] = ["Ana Rojas", "Luis Vaca", "Marta Soto", "Pedro Luna"].map(
  (nombre, i) => ({ key: `d${String(i)}`, nombre, cargo: "compras", correo: "" }),
);

/**
 * **Dentro de un registro que cambia.** «Deshacer» devuelve el contacto y no lo demás: la nota
 * que se escribió mientras tanto queda. Y al pasar a otro registro, sus contactos empiezan como
 * dice `defaultOpen` —plegados si son más de tres—, no como quedaron los del anterior. El aviso de
 * uno que se quitó sobrevive a las dos cosas: con todo descartado ya volvió, y de otro cliente no es.
 */
export const DentroDeUnRegistro: Story = {
  render: function Render() {
    const [cliente, setCliente] = useState<{ nota: string; contactos: readonly Contacto[] }>({
      nota: "",
      contactos: CONTACTOS,
    });
    return (
      <ToastProvider>
        <div className="flex max-w-2xl flex-col gap-4 rounded-box border border-line bg-surface p-4">
          <Field label="Nota">
            <TextInput
              value={cliente.nota}
              onChange={(nota) => setCliente({ ...cliente, nota })}
            />
          </Field>
          <FormList
            label="Contactos"
            items={cliente.contactos}
            keyOf={(contacto) => contacto.key}
            onChange={(contactos) => setCliente({ ...cliente, contactos })}
            titleOf={(contacto) => contacto.nombre}
          >
            {(contacto, set) => <Campos contacto={contacto} set={set} />}
          </FormList>
          <div>
            <Button onClick={() => setCliente({ nota: "", contactos: CONTACTOS })}>
              Descartar
            </Button>
            <Button onClick={() => setCliente({ nota: "", contactos: CUATRO })}>
              Cliente siguiente
            </Button>
          </div>
        </div>
      </ToastProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Quitar Rosa Quispe" }));
    const nota = canvas.getByRole("textbox", { name: "Nota" });
    await userEvent.type(nota, "Paga a 30 días");
    await userEvent.click(
      await within(document.body).findByRole("button", { name: "Deshacer" }),
    );
    await expect(await canvas.findByRole("button", { name: "Rosa Quispe" })).toBeVisible();
    await expect(nota).toHaveValue("Paga a 30 días");

    /* Lo que pasó mientras el aviso seguía ahí: se descartó todo, o se pasó a otro cliente. */
    const quitarA = async (nombre: string, despues: string) => {
      await userEvent.click(canvas.getByRole("button", { name: `Quitar ${nombre}` }));
      const deshacer = await within(document.body).findByRole("button", { name: "Deshacer" });
      await userEvent.click(canvas.getByRole("button", { name: despues }));
      await userEvent.click(deshacer);
      await waitFor(() => expect(deshacer).not.toBeInTheDocument());
    };
    await quitarA("Rosa Quispe", "Descartar");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
    await quitarA("Rosa Quispe", "Cliente siguiente");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4);
    await expect(canvas.queryByRole("button", { name: "Rosa Quispe" })).toBeNull();

    const ana = await canvas.findByRole("button", { name: "Ana Rojas" });
    await expect(ana).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("textbox", { name: "Nombre" })).toBeNull();
    await userEvent.click(ana);
    await expect(canvas.getAllByRole("textbox", { name: "Nombre" })).toHaveLength(1);
  },
};

/** **Lo que hay que corregir, junto**: lo dice el servidor, y cada frase lleva a su campo —
 *  también al que está plegado. */
export const LoQueHayQueCorregir: Story = {
  render: function Render() {
    const [contactos, setContactos] = useState<readonly Contacto[]>(CONTACTOS);
    const formulario = useRef<HTMLDivElement>(null);
    const ir = (campo: string) => () => goToField(formulario.current, campo);
    return (
      <div
        ref={formulario}
        className="flex max-w-2xl flex-col gap-4 rounded-box border border-line bg-surface p-4"
      >
        <FormProblems
          items={[
            {
              id: "limite",
              label: "Límite de crédito",
              message: "supera el que tiene aprobado; se guarda igual",
              tone: "warn",
              onOpen: ir("limite"),
            },
            {
              id: "nit",
              label: "NIT",
              message: "ya lo tiene otro cliente",
              onOpen: ir("nit"),
            },
            {
              id: "correo",
              label: "Correo de Iván Mamani",
              message: "falta el dominio",
              onOpen: ir("contactos/b/correo"),
            },
          ]}
        />
        <FormSection title="Cliente" columns={2}>
          <Field label="NIT" name="nit" error="Ya lo tiene otro cliente.">
            <TextInput value="1023456021" onChange={() => undefined} />
          </Field>
          <Field label="Límite de crédito" name="limite">
            <TextInput value="80000" onChange={() => undefined} />
          </Field>
        </FormSection>
        <FormList
          label="Contactos"
          items={contactos}
          keyOf={(contacto) => contacto.key}
          onChange={setContactos}
          titleOf={(contacto) => contacto.nombre}
          detailOf={(contacto) => <Tag>{cargoDe(contacto.cargo)}</Tag>}
          defaultOpen="none"
          min={1}
        >
          {(contacto, set) => (
            <Campos
              contacto={contacto}
              set={set}
              error={contacto.key === "b" ? "Falta el dominio." : undefined}
            />
          )}
        </FormList>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const aviso = canvasElement.querySelector<HTMLElement>("[data-ui='form-problems']")!;
    await expect(aviso).toHaveTextContent("3 cosas por corregir");
    /* Lo que impide guardar va primero, venga como venga. */
    const frases = within(aviso).getAllByRole("button");
    await expect(frases.map((una) => una.textContent)).toEqual([
      "NIT: ya lo tiene otro cliente",
      "Correo de Iván Mamani: falta el dominio",
      "Límite de crédito: supera el que tiene aprobado; se guarda igual",
    ]);
    await userEvent.click(frases[0]!);
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "NIT" })).toHaveFocus());

    /* El campo está plegado: se abre su bloque, y el cursor queda en él. */
    await expect(canvas.queryByRole("textbox", { name: "Correo" })).toBeNull();
    await userEvent.click(frases[1]!);
    await waitFor(() =>
      expect(canvas.getByRole("textbox", { name: "Correo" })).toHaveFocus(),
    );
    await expect(canvas.getByRole("textbox", { name: "Correo" })).toHaveValue(
      "ivan@ejemplo.bo",
    );
  },
};

/** **Solo lectura**, y sin ninguno: se dice, no se deja una caja vacía. */
export const SoloLectura: Story = {
  render: () => (
    <div className="flex max-w-2xl flex-col gap-6 rounded-box border border-line bg-surface p-4">
      <FormList
        label="Contactos"
        items={CONTACTOS}
        keyOf={(contacto) => contacto.key}
        titleOf={(contacto) => contacto.nombre}
        detailOf={(contacto) => cargoDe(contacto.cargo)}
      >
        {(contacto, set) => <Campos contacto={contacto} set={set} />}
      </FormList>
      <FormList
        label="Direcciones de entrega"
        items={[]}
        keyOf={() => ""}
        empty="Se entrega en la dirección del cliente."
      >
        {() => null}
      </FormList>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.queryByRole("button", { name: /Quitar|Agregar/ })).toBeNull();
    await expect(canvas.getByText("rosa@ejemplo.bo")).toBeVisible();
    await expect(canvas.getByText("Se entrega en la dirección del cliente.")).toBeVisible();
  },
};

/**
 * **El cuarto no pliega a los otros.** Con tres o menos arrancan abiertos y con más, plegados: eso
 * es cómo empiezan. Uno más —agregado, o que llegó del servidor— no cierra los que se estaban
 * escribiendo.
 */
export const ElCuartoNoPliegaALosOtros: Story = {
  render: function Render() {
    const [contactos, setContactos] = useState<readonly Contacto[]>(CUATRO.slice(0, 3));
    return (
      <div className="max-w-2xl rounded-box border border-line bg-surface p-4">
        <Button size="sm" onClick={() => setContactos([...contactos, CUATRO[3]!])}>
          Traer otro
        </Button>
        <FormList
          label="Contactos"
          items={contactos}
          keyOf={(contacto) => contacto.key}
          onChange={setContactos}
          newItem={() => ({ key: "nuevo", nombre: "", cargo: "", correo: "" })}
          addLabel="Agregar un contacto"
          titleOf={(contacto) => contacto.nombre}
        >
          {(contacto, set) => <Campos contacto={contacto} set={set} />}
        </FormList>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("textbox", { name: "Nombre" })).toHaveLength(3);
    await userEvent.click(canvas.getByRole("button", { name: "Agregar un contacto" }));
    await waitFor(() =>
      expect(canvas.getAllByRole("textbox", { name: "Nombre" })[3]).toHaveFocus(),
    );
    await expect(canvas.getAllByRole("textbox", { name: "Nombre" })).toHaveLength(4);
    await userEvent.click(canvas.getByRole("button", { name: "Traer otro" }));
    const llegado = await canvas.findByRole("button", { name: /^Pedro Luna/ });
    await expect(llegado).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getAllByRole("textbox", { name: "Nombre" })).toHaveLength(4);
  },
};

/** **Quien ya escribe conserva el cursor**: una pantalla que se abre lo pone en su primer campo, y
 *  si llega tarde —un equipo lento— no toca lo que la persona ya escribió ahí ni la saca de otro. */
export const QuienYaEscribeConservaElCursor: Story = {
  render: function Render() {
    const [nombre, setNombre] = useState("");
    const [nit, setNit] = useState("");
    return (
      <div className="max-w-2xl rounded-box border border-line bg-surface p-4">
        <FormSection title="Cliente nuevo" columns={2}>
          <Field label="Nombre" name="nombre">
            <TextInput value={nombre} onChange={setNombre} />
          </Field>
          <Field label="NIT" name="nit">
            <TextInput value={nit} onChange={setNit} />
          </Field>
        </FormSection>
      </div>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    /** The screen asks for the cursor; it arrives when the story says so. */
    const pedirElCursor = () => {
      const frames: FrameRequestCallback[] = [];
      const frame = spyOn(window, "requestAnimationFrame").mockImplementation((arrive) =>
        frames.push(arrive),
      );
      goToField(canvasElement, "nombre");
      frame.mockRestore();
      return () => frames.forEach((arrive) => arrive(performance.now()));
    };
    const nombre = canvas.getByRole("textbox", { name: "Nombre" });
    const nit = canvas.getByRole("textbox", { name: "NIT" });

    // Nobody is writing: it arrives, as always.
    pedirElCursor()();
    await expect(nombre).toHaveFocus();
    nombre.blur();

    // In the very field: what was written stays, and the next key goes after it.
    const llegaTarde = pedirElCursor();
    await userEvent.type(nombre, "Ro");
    llegaTarde();
    await userEvent.keyboard("sa");
    await expect(nombre).toHaveValue("Rosa");
    nombre.blur();

    // In another one: it is not taken away.
    const llegaMasTarde = pedirElCursor();
    await userEvent.type(nit, "10");
    llegaMasTarde();
    await userEvent.keyboard("23");
    await expect(nit).toHaveValue("1023");
    await expect(nombre).toHaveValue("Rosa");
  },
};
