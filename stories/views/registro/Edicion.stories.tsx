import {
  Button,
  DataField,
  Field,
  FormSection,
  FormStyleProvider,
  Record,
  SegmentedControl,
  TextInput,
  ViewStyleProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

const meta: Meta = {
  /* Screens a person works on: one primary action, and a second pass in dark (vitest). */
  tags: ["screen"],
  title: "4 · Vistas/Registro/Edición",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Editar un registro: guardar y descartar sin acciones en el riel, y el estilo de formulario «settings».",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/**
 * **Editar un registro que no declara acciones.** Lo que se escribe es lo que la persona está
 * haciendo: que aparezca «Guardar» no puede mover el papel. Sin `Record.Actions` el registro
 * se montaba sin papel y, con la primera letra, `dirty` lo pasaba a papel: el árbol cambiaba,
 * el campo se desmontaba y el foco se perdía después de una sola letra.
 */
export const EditarSinAcciones: Story = {
  render: function Render() {
    const [name, setName] = useState("Constructora Illimani");
    const [saved, setSaved] = useState(name);
    const [saving, setSaving] = useState(false);
    /* A save that takes a moment, like a real one: what the rail says while it runs and
       right after is the point of this story. */
    const save = () => {
      setSaving(true);
      setTimeout(() => {
        setSaved(name);
        setSaving(false);
      }, 400);
    };
    const changed = name !== saved;
    return (
      <Record
        identity={{ title: saved }}
        dirty={
          changed
            ? { onSave: save, onDiscard: () => setName(saved), saving, changes: 1 }
            : undefined
        }
      >
        <Record.Paper>
          <Field label="Razón social" changed={changed}>
            <TextInput value={name} onChange={setName} />
          </Field>
        </Record.Paper>
      </Record>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Razón social" });
    await userEvent.click(field);
    await userEvent.type(field, " SRL");
    /* Every letter landed in the same field, and it still has the focus. */
    await expect(field).toHaveValue("Constructora Illimani SRL");
    await expect(field).toHaveFocus();
    /* What changed is said by the field. The rail adds no third «sin guardar» mark: its
       two buttons only exist while something changed. The count still reaches a screen
       reader, as the Save button's description. */
    await expect(field).toHaveAccessibleDescription("modificado");
    await expect(
      canvas.queryAllByText(/sin guardar/).every((mark) => mark.offsetParent === null),
    ).toBe(true);
    /* The rail's, not the phone's thumb bar (hidden on a desk). */
    const save = canvas
      .getAllByRole("button", { name: /Guardar/ })
      .find((button) => button.offsetParent !== null)!;
    await expect(save).toHaveAccessibleDescription("1 cambio sin guardar");
    /* Saving, the button keeps the focus and says it is busy; a second press is not a
       second save. */
    await userEvent.click(save);
    const busy = canvas.getByRole("button", { name: /Guardando/ });
    await expect(busy).toHaveAttribute("aria-busy", "true");
    await expect(busy).toHaveFocus();
    /* Then it says it is done, by itself. */
    await expect(
      await canvas.findByText("Guardado", { selector: "[role=status]" }),
    ).toBeInTheDocument();
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Constructora Illimani SRL",
    );
    /* Save left with the save, and the focus did not fall to the page: it is on the name. */
    await waitFor(() => expect(canvas.getByRole("heading", { level: 1 })).toHaveFocus());
  },
};

/**
 * **Una pila de comprobantes para cargar.** «Guardar y nuevo» guarda éste y deja el siguiente
 * en su lugar, listo para escribir (`dirty.onSaveAndNew`, también con ⌘⇧S). Un registro que ya
 * existe no lo ofrece: ahí no hay un siguiente. Lo que impide guardar lo apaga igual que a
 * «Guardar».
 */
export const GuardarYNuevo: Story = {
  render: function Render() {
    const [detalle, setDetalle] = useState("");
    const [guardados, setGuardados] = useState<string[]>([]);
    const [guardando, setGuardando] = useState(false);
    const guardar = () => {
      setGuardando(true);
      setTimeout(() => {
        setGuardados((antes) => [...antes, detalle]);
        setDetalle("");
        setGuardando(false);
      }, 200);
    };
    return (
      <Record
        identity={{ title: "Nuevo gasto" }}
        dirty={
          detalle === ""
            ? undefined
            : {
                onSave: guardar,
                onSaveAndNew: guardar,
                onDiscard: () => setDetalle(""),
                saving: guardando,
                changes: 1,
                blocked: detalle.length < 3 ? "Falta el detalle" : undefined,
              }
        }
      >
        <Record.Paper>
          <Field label="Detalle" changed={detalle !== ""}>
            <TextInput value={detalle} onChange={setDetalle} />
          </Field>
          <ul aria-label="Guardados" className="text-meta text-muted">
            {guardados.map((uno, i) => (
              <li key={i}>{uno}</li>
            ))}
          </ul>
        </Record.Paper>
      </Record>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Detalle" });
    const shown = (name: RegExp) =>
      canvas
        .queryAllByRole("button", { name })
        .find((button) => button.offsetParent !== null);
    await userEvent.type(field, "Ta");
    /* What stops one stops the other, and says why. */
    await expect(shown(/^Guardar y nuevo$/)).toBeDisabled();
    await expect(shown(/^Guardar y nuevo$/)).toHaveAccessibleDescription(/Falta el detalle/);
    await userEvent.type(field, "xi");
    await userEvent.click(shown(/^Guardar y nuevo$/)!);
    /* While it travels, a second press is not a second save — and the focus stays where it was. */
    await expect(shown(/^Guardar y nuevo$/)).toHaveAttribute("aria-disabled", "true");
    await expect(shown(/^Guardar y nuevo$/)).toHaveFocus();
    await userEvent.click(shown(/^Guardar y nuevo$/)!);
    const guardados = canvas.getByRole("list", { name: "Guardados" });
    await waitFor(() => expect(guardados).toHaveTextContent("Taxi"));
    await expect(within(guardados).getAllByRole("listitem")).toHaveLength(1);
    await expect(field).toHaveValue("");
    /* The next, without leaving the keyboard. */
    await userEvent.type(field, "Almuerzo");
    const [command] = shown(/^Guardar y nuevo$/)!
      .getAttribute("aria-keyshortcuts")!
      .split("+");
    await userEvent.keyboard(`{${command!}>}{Shift>}s{/Shift}{/${command!}}`);
    await waitFor(() => expect(within(guardados).getAllByRole("listitem")).toHaveLength(2));
    await expect(guardados).toHaveTextContent("TaxiAlmuerzo");
  },
};

/**
 * **«Guardar y nuevo» en un teléfono**, en los tres lugares donde vive «Guardar»: la barra de
 * abajo, la píldora de los ajustes y la del estilo moderno. Tres botones no entran en una fila:
 * lo que falta va arriba, y «Guardar» abajo, solo y de lado a lado.
 */
export const GuardarYNuevoEnElTelefono: Story = {
  /* Three records side by side to compare them: not one screen. */
  tags: ["!screen"],
  render: function Render() {
    const gasto = (
      <Record
        identity={{ title: "Nuevo gasto" }}
        dirty={{
          onSave: () => undefined,
          onSaveAndNew: () => undefined,
          onDiscard: () => undefined,
          changes: 2,
          blocked: "Falta: Proveedor",
        }}
      >
        <Record.Rail>
          <Record.Dock actions={[]} />
        </Record.Rail>
        <Record.Paper>
          <Field label="Detalle" changed>
            <TextInput value="Taxi" onChange={() => undefined} />
          </Field>
        </Record.Paper>
      </Record>
    );
    return (
      <div className="flex flex-wrap items-start gap-4 bg-ground p-4">
        <div role="group" aria-label="La barra de abajo" className="flex w-80 flex-col">
          {gasto}
        </div>
        <div role="group" aria-label="Ajustes" className="flex w-80 flex-col">
          <FormStyleProvider value="settings">{gasto}</FormStyleProvider>
        </div>
        <div role="group" aria-label="Moderno" className="flex w-80 flex-col">
          <ViewStyleProvider value="modern">{gasto}</ViewStyleProvider>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const place of ["La barra de abajo", "Ajustes", "Moderno"]) {
      const phone = canvas.getByRole("group", { name: place });
      const { left, right } = phone.getBoundingClientRect();
      const [discard, next, save] = ["Descartar", "Guardar y nuevo", "Guardar"].map((name) =>
        within(phone)
          .getAllByRole("button", { name })
          .find((button) => button.offsetParent !== null)!
          .getBoundingClientRect(),
      );
      for (const box of [discard!, next!, save!]) {
        await expect(box.left).toBeGreaterThanOrEqual(left);
        await expect(box.right).toBeLessThanOrEqual(right);
      }
      /* Save, alone in its row, from side to side. */
      await expect(next!.top).toBe(discard!.top);
      await expect(save!.top).toBeGreaterThan(next!.bottom);
      await expect(save!.width).toBeGreaterThan(discard!.width + next!.width);
      const reason = within(phone)
        .getAllByText("Falta: Proveedor")
        .find((one) => one.offsetParent !== null)!;
      await expect(reason.scrollWidth).toBeLessThanOrEqual(reason.clientWidth);
      await expect(reason.getBoundingClientRect().bottom).toBeLessThanOrEqual(discard!.top);
    }
  },
};

/**
 * **El estilo «ajustes»: cada campo una fila que dice qué pide.** Una aplicación lo elige
 * una vez (`FormStyleProvider value="settings"`) y todos sus registros cambian: la etiqueta y
 * su ayuda escrita a la izquierda, el control a la derecha, «(opcional)» donde puede quedar
 * vacío; cada sección una tarjeta, con el índice de las secciones a la izquierda; y
 * Guardar flotando abajo, al centro, apenas algo cambia.
 *
 * Es para formularios que se llenan de vez en cuando y se leen antes de escribir — la
 * cuenta de un usuario, la configuración de un colegio —. La hoja densa de un ERP sigue
 * siendo `dense`, el de siempre.
 */
export const Ajustes: Story = {
  render: function Render() {
    const inicial = {
      tipo: "usuario",
      usuario: "info",
      dominio: "staging.sincpro.dev",
      nombre: "",
      telefono: "",
      correo: "",
    };
    const [guardado, setGuardado] = useState(inicial);
    const [cuenta, setCuenta] = useState(inicial);
    const [guardando, setGuardando] = useState(false);
    /* A save that takes a moment, like a real one: «Guardado» answers it where Save was. */
    const guardar = () => {
      setGuardando(true);
      setTimeout(() => {
        setGuardado(cuenta);
        setGuardando(false);
      }, 300);
    };
    const poner = (campo: keyof typeof inicial) => (valor: string) =>
      setCuenta((antes) => ({ ...antes, [campo]: valor }));
    const cambio = (campo: keyof typeof inicial) => cuenta[campo] !== guardado[campo];
    const cambios = (Object.keys(inicial) as (keyof typeof inicial)[]).filter(cambio).length;
    return (
      <FormStyleProvider value="settings">
        <Record
          identity={{ title: "Editar cuenta" }}
          placement="page"
          dirty={
            cambios === 0
              ? undefined
              : {
                  onSave: guardar,
                  onDiscard: () => setCuenta(guardado),
                  saving: guardando,
                  changes: cambios,
                }
          }
        >
          <Record.Rail>
            <Record.Crumbs crumbs={[{ label: "Cuentas", onClick: () => undefined }]} />
          </Record.Rail>
          <Record.Paper layout="horizontal">
            <FormSection title="Cuenta">
              <Field
                label="Tipo de cuenta"
                hint="Una cuenta de grupo reparte el correo entre sus miembros."
                changed={cambio("tipo")}
              >
                <SegmentedControl
                  value={cuenta.tipo}
                  onChange={poner("tipo")}
                  options={[
                    { value: "usuario", label: "Usuario" },
                    { value: "grupo", label: "Grupo" },
                  ]}
                />
              </Field>
              <Field
                label="Usuario"
                hint="El nombre de la cuenta: la parte del correo antes de la @."
                required
                changed={cambio("usuario")}
              >
                <TextInput value={cuenta.usuario} onChange={poner("usuario")} />
              </Field>
              <DataField
                label="Dominio"
                hint="Se elige al crear la cuenta y no cambia."
                value={cuenta.dominio}
              />
              <Field
                label="Nombre completo"
                hint="Cómo aparece en los correos que envía."
                optional
                changed={cambio("nombre")}
              >
                <TextInput value={cuenta.nombre} onChange={poner("nombre")} />
              </Field>
            </FormSection>
            <FormSection title="Contacto" hint="Para avisos de la cuenta, no se publica.">
              <Field label="Teléfono" optional changed={cambio("telefono")}>
                <TextInput value={cuenta.telefono} onChange={poner("telefono")} />
              </Field>
              <Field
                label="Correo de recuperación"
                hint="Adonde llega el enlace para elegir una contraseña nueva."
                optional
                changed={cambio("correo")}
              >
                <TextInput value={cuenta.correo} onChange={poner("correo")} />
              </Field>
            </FormSection>
          </Record.Paper>
        </Record>
      </FormStyleProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The help is written out, and it is what describes the control. */
    const usuario = canvas.getByRole("textbox", { name: /Usuario/ });
    await expect(usuario).toHaveAccessibleDescription(
      "El nombre de la cuenta: la parte del correo antes de la @.",
    );
    await expect(
      canvas.getByText("El nombre de la cuenta: la parte del correo antes de la @."),
    ).toBeVisible();
    /* A field that may stay empty says so; a required one does not. */
    await expect(canvas.getAllByText("(opcional)")).toHaveLength(3);
    /* The index names the sections. */
    const indice = canvas.getByRole("navigation", { name: "Secciones del formulario" });
    await expect(
      within(indice)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Cuenta", "Contacto"]);
    /* Nothing changed: no Save anywhere. */
    await expect(canvas.queryByRole("button", { name: /Guardar/ })).toBeNull();
    /* The first change brings Save, floating — not in the rail. */
    await userEvent.type(canvas.getByRole("textbox", { name: /Nombre completo/ }), "Info");
    const guardar = canvas
      .getAllByRole("button", { name: /Guardar/ })
      .filter((button) => button.offsetParent !== null);
    await expect(guardar).toHaveLength(1);
    await expect(guardar[0]?.closest("[data-ui='dirty.bar']")).not.toBeNull();
    await userEvent.click(guardar[0]!);
    await expect(
      await canvas.findByText("Guardado", { selector: "[role=status]" }),
    ).toBeInTheDocument();
  },
};

const CAMPOS = [
  "Razón social",
  "NIT",
  "Matrícula",
  "Representante",
  "Ciudad",
  "Dirección",
  "Teléfono",
  "Correo",
];

/**
 * **Lo que se rechazó se ve desde donde se guardó.** En un formulario largo «Guardar» flota
 * abajo y lo que falló se dice arriba de todo: sin traerlo a la vista, el botón parece muerto.
 * Lo mismo cuando otra persona guardó primero. La página no se mueve si el campo rechazado está
 * a la vista —ya lo dice él— ni por un aviso que llega sin que nadie haya guardado.
 */
export const RechazoALaVista: Story = {
  render: function Render() {
    const [written, setWritten] = useState<Readonly<Record<string, string>>>({});
    const [saves, setSaves] = useState(0);
    const [saving, setSaving] = useState(false);
    const [isObserved, setIsObserved] = useState(false);
    const changes = Object.keys(written).length;
    const answered = saving ? 0 : saves;
    return (
      <div role="region" aria-label="La empresa" className="h-96 overflow-auto">
        <FormStyleProvider value="sections">
          <Record
            identity={{ title: "La empresa" }}
            placement="page"
            error={
              answered === 1
                ? "El servidor no contestó: no se sabe si se guardó."
                : answered === 2
                  ? "Revisá lo que está marcado."
                  : null
            }
            dirty={
              changes === 0
                ? undefined
                : {
                    onSave: () => {
                      setSaves((times) => times + 1);
                      setSaving(true);
                      setTimeout(() => setSaving(false), 50);
                    },
                    onDiscard: () => setWritten({}),
                    saving,
                    changes,
                  }
            }
          >
            <Record.Paper>
              {answered < 3 ? null : (
                <Record.Notice tone="bad" title="Otra persona la guardó primero.">
                  Leela de nuevo antes de guardar lo tuyo.
                </Record.Notice>
              )}
              {isObserved ? (
                <Record.Notice tone="bad" title="Cuenta observada.">
                  No se le puede facturar.
                </Record.Notice>
              ) : null}
              <FormSection title="Sus datos">
                {CAMPOS.map((campo) => (
                  <Field
                    key={campo}
                    label={campo}
                    error={
                      answered === 2 && campo === "Correo" ? "Ya lo tiene otra." : undefined
                    }
                  >
                    <TextInput
                      value={written[campo] ?? ""}
                      onChange={(value) => setWritten((now) => ({ ...now, [campo]: value }))}
                    />
                  </Field>
                ))}
                <Button role="secondary" onClick={() => setIsObserved(true)}>
                  Consultar su estado
                </Button>
              </FormSection>
            </Record.Paper>
          </Record>
        </FormStyleProvider>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = canvas.getByRole("region", { name: "La empresa" });
    const isInSight = (element: HTMLElement) => {
      const { top, bottom } = element.getBoundingClientRect();
      const box = page.getBoundingClientRect();
      return top >= box.top && bottom <= box.bottom;
    };
    const correo = canvas.getByRole("textbox", { name: /^Correo/ });
    const saveFromTheFoot = async () => {
      correo.scrollIntoView({ block: "center" });
      await userEvent.click(canvas.getByRole("button", { name: "Guardar" }));
    };
    await userEvent.type(correo, "ventas@illimani.example");

    await saveFromTheFoot();
    const failure = await canvas.findByText(/no se sabe si se guardó/);
    await waitFor(() => expect(isInSight(failure)).toBe(true));

    await saveFromTheFoot();
    const taken = await canvas.findByText("Ya lo tiene otra.");
    /* What the page would do, it does in the next frames. */
    await new Promise((resolve) => setTimeout(resolve, 150));
    await expect(isInSight(taken)).toBe(true);

    await saveFromTheFoot();
    const conflict = await canvas.findByText("Otra persona la guardó primero.");
    await waitFor(() => expect(isInSight(conflict)).toBe(true));

    await userEvent.click(canvas.getByRole("button", { name: "Consultar su estado" }));
    const notice = await canvas.findByText("Cuenta observada.");
    await new Promise((resolve) => setTimeout(resolve, 150));
    await expect(isInSight(notice)).toBe(false);
  },
};

/**
 * **El foco no se cae cuando su botón se va.** «Aprobar» deja de estar apenas aprueba, y
 * «Descartar» apenas descarta: con el teclado, el foco caía al principio de la página. Queda en
 * el nombre del registro, donde se empieza a leer lo que pasó. Quien no tenía el foco en ningún
 * botón sigue sin tenerlo: nadie se lo lleva.
 */
export const ElFocoCuandoSuBotonSeVa: Story = {
  render: function Render() {
    const [state, setState] = useState<"borrador" | "aprobada" | "pagada">("borrador");
    const [note, setNote] = useState("");
    return (
      <Record
        identity={{ title: "Factura 128", tag: { label: state } }}
        placement="page"
        dirty={
          note === ""
            ? undefined
            : { onSave: () => undefined, onDiscard: () => setNote(""), changes: 1 }
        }
      >
        <Record.Rail>
          <Record.Dock
            label="Acciones de la factura"
            actions={
              state === "borrador"
                ? [
                    {
                      id: "approve",
                      label: "Aprobar",
                      primary: true,
                      onSelect: () => setState("aprobada"),
                    },
                  ]
                : state === "aprobada"
                  ? [{ id: "print", label: "Imprimir", onSelect: () => undefined }]
                  : []
            }
          />
        </Record.Rail>
        <Record.Paper>
          <Field label="Nota">
            <TextInput value={note} onChange={setNote} />
          </Field>
          <Button
            role="secondary"
            onClick={() => void setTimeout(() => setState("pagada"), 120)}
          >
            Esperar el pago
          </Button>
        </Record.Paper>
      </Record>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole("heading", { name: "Factura 128" });

    await userEvent.type(canvas.getByRole("textbox", { name: "Nota" }), "Pagan el lunes");
    const discard = canvas
      .getAllByRole("button", { name: "Descartar" })
      .find((button) => button.offsetParent !== null)!;
    discard.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(name).toHaveFocus());

    canvas.getByRole("button", { name: "Aprobar" }).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(name).toHaveFocus());

    /* «Imprimir» leaves too, and nobody was on it: what changes on its own takes no focus. */
    await userEvent.click(canvas.getByRole("button", { name: "Esperar el pago" }));
    (document.activeElement as HTMLElement).blur();
    await waitFor(() => expect(canvas.getByText("pagada")).toBeVisible());
    await expect(document.body).toHaveFocus();
  },
};
