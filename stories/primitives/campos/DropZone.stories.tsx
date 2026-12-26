import {
  Button,
  CameraCapture,
  DropZone,
  ENGLISH_COPY,
  Field,
  SPANISH_COPY,
  UiCopyProvider,
  VoiceCapture,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { camaraDePrueba, microfonoDePrueba } from "../../support/camara";

const meta = {
  title: "2 · Primitivas/Campos/Archivos · soltar o elegir",
  component: DropZone,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Soltá un archivo o elegilo. Arrastrar es un gesto de mouse, así que la zona nunca es la única entrada: el botón «elegir archivo» abre el diálogo del sistema desde el teclado, y la zona también acepta pegar un archivo copiado. El progreso es una barra de verdad y la falla es una frase. Dónde vive —un diálogo, un paso de un asistente— lo decide quien la usa.",
      },
    },
  },
} satisfies Meta<typeof DropZone>;

export default meta;
type Story = StoryObj<typeof meta>;

type Estado =
  | { kind: "idle" }
  | { kind: "uploading"; name: string; size: number; progress: number }
  | { kind: "done"; name: string; size: number }
  | { kind: "failed"; name: string };

function kb(bytes: number): string {
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  return `${(bytes / 1024).toLocaleString("es-BO", { maximumFractionDigits: 1 })} kB`;
}

/**
 * **Adjuntar la factura del proveedor.** La compra a «Importadora y Exportadora del Oriente
 * Boliviano Ltda.» necesita su factura en PDF. Elegí un archivo con el botón (o soltalo):
 * un PDF sube con su barra; cualquier otra cosa vuelve con la frase de por qué no se pudo
 * leer, y con el gesto para probar otro.
 */
export const AdjuntarFactura: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [estado, setEstado] = useState<Estado>({ kind: "idle" });

    useEffect(() => {
      if (estado.kind !== "uploading") return;
      const timer = setTimeout(() => {
        setEstado(
          estado.progress >= 100
            ? { kind: "done", name: estado.name, size: estado.size }
            : { ...estado, progress: Math.min(100, estado.progress + 20) },
        );
      }, 250);
      return () => clearTimeout(timer);
    }, [estado]);

    const onFile = (file: File) => {
      const pdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      setEstado(
        pdf
          ? { kind: "uploading", name: file.name, size: file.size, progress: 0 }
          : { kind: "failed", name: file.name },
      );
    };

    return (
      <div className="flex max-w-xl flex-col gap-3 rounded-box border border-line bg-surface p-4">
        <Field
          label="Factura del proveedor"
          hint="El PDF que mandó el proveedor, tal cual. Se adjunta a la compra OC/2026/0418."
        >
          <DropZone
            accept=".pdf,application/pdf"
            label="Soltá acá el PDF de la factura"
            busy={estado.kind === "uploading"}
            progress={estado.kind === "uploading" ? estado.progress : undefined}
            fileName={estado.kind === "uploading" ? estado.name : undefined}
            fileDetail={
              estado.kind === "uploading"
                ? `${kb((estado.size * estado.progress) / 100)} de ${kb(estado.size)}`
                : undefined
            }
            error={
              estado.kind === "failed"
                ? `«${estado.name}» no es un PDF. La factura del proveedor se adjunta en PDF, como la emitió.`
                : null
            }
            onFile={onFile}
            onChooseAnother={() => setEstado({ kind: "idle" })}
          />
        </Field>
        {estado.kind === "done" ? (
          <p className="text-meta text-good" role="status">
            Se adjuntó «{estado.name}» ({kb(estado.size)}) a la compra OC/2026/0418.
          </p>
        ) : null}
      </div>
    );
  },
};

/** Los tres momentos quietos, lado a lado: esperando, subiendo —con la cifra de lo que va— y
 *  la falla con la frase del servidor entera. */
export const Estados: Story = {
  args: { onFile: () => {} },
  render: () => (
    <div className="grid max-w-5xl gap-5 lg:grid-cols-3">
      <div className="rounded-box border border-line bg-surface p-4">
        <DropZone
          accept=".pdf"
          label="Soltá acá el extracto del banco"
          onFile={() => {}}
          onCancel={() => {}}
        />
      </div>
      <div className="rounded-box border border-line bg-surface p-4">
        <DropZone
          busy
          progress={62}
          fileName="extracto_BNB_octubre_2026.pdf"
          fileDetail="1,2 MB de 1,9 MB"
          onFile={() => {}}
        />
      </div>
      <div className="rounded-box border border-line bg-surface p-4">
        <DropZone
          label="Soltá acá la planilla de inventario"
          error="La fila 418 tiene «12,5,0» en la columna «cantidad»: no es un número. Corregila y volvé a subir la planilla."
          onFile={() => {}}
          onChooseAnother={() => {}}
        />
      </div>
    </div>
  ),
};

/** **Las fotos de un evento, de una vez.** Con `multiple` cada soltada o elección llega en
 *  UNA llamada a `onFiles`, en su orden. Con `max` pasan los primeros y la zona dice cuántos
 *  dejó afuera: un recorte callado es una foto que nadie sabe que falta. Listar lo elegido,
 *  con miniaturas y para quitar de a uno, es `Attachments`, que dibuja esta misma zona. */
export const VariasALaVez: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [lote, setLote] = useState<string[]>([]);
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <Field label="Fotos del evento">
          <DropZone
            multiple
            max={2}
            accept="image/*"
            onFiles={(files) => setLote(files.map((f) => f.name))}
          />
        </Field>
        <p className="text-meta text-muted" data-testid="lote">
          {lote.join(" · ") || "—"}
        </p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error("the zone draws no file input");
    await expect(input.multiple).toBe(true);
    const foto = (name: string) => new File(["·"], name, { type: "image/jpeg" });
    await userEvent.upload(input, [foto("a.jpg"), foto("b.jpg"), foto("c.jpg")]);
    // The first two pass, in their order, in one batch…
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-testid="lote"]')?.textContent).toBe(
        "a.jpg · b.jpg",
      ),
    );
    // …and the zone says what it left out.
    await expect(canvasElement.querySelector('[role="status"]')?.textContent).toMatch(/2.*3/);
  },
};

/** **El archivo que ya tiene.** La planilla que se va a importar, el comprobante que sale con el
 *  formulario: elegido, la zona dice CUÁL y ofrece cambiarlo o quitarlo. Antes seguía pidiendo
 *  un archivo, y quien lo había elegido no sabía si se había tomado. */
export const LoQueYaTiene: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [archivo, setArchivo] = useState<File | null>(null);
    return (
      <div className="max-w-xl">
        <Field label="Planilla de socios">
          <DropZone
            accept=".csv,.xlsx"
            fileName={archivo?.name}
            fileDetail={
              archivo === null ? undefined : `${kb(archivo.size)} · listo para importar`
            }
            onFile={setArchivo}
            onCancel={() => setArchivo(null)}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const elegir = async (name: string) =>
      userEvent.upload(
        canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!,
        new File(["a;b"], name, { type: "text/csv" }),
      );
    /* Nothing chosen: nothing to take back. */
    await expect(c.queryByText("Quitar")).toBeNull();
    await expect(c.queryByText("Cancelar")).toBeNull();
    await elegir("socios_2026.csv");
    await expect(await c.findByText("socios_2026.csv")).toBeVisible();
    await expect(c.getByText("3 B · listo para importar")).toBeVisible();
    await expect(c.queryByText("Soltá un archivo acá, o elegí uno.")).toBeNull();
    await expect(c.getByRole("button", { name: "Planilla de socios Cambiar" })).toBeVisible();
    await elegir("socios_corregido.csv");
    await expect(await c.findByText("socios_corregido.csv")).toBeVisible();
    await userEvent.click(c.getByText("Quitar"));
    await expect(await c.findByText("Soltá un archivo acá, o elegí uno.")).toBeVisible();
  },
};

/** **Arrepentirse a mitad de camino.** Mientras sube se puede cancelar; después no hay nada que
 *  cancelar y el botón no está. */
export const CancelarMientrasSube: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [subiendo, setSubiendo] = useState(true);
    return (
      <div className="max-w-xl">
        <DropZone
          busy={subiendo}
          progress={40}
          fileName={subiendo ? "planos_del_taller.pdf" : undefined}
          onFile={() => {}}
          onCancel={() => setSubiendo(false)}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("progressbar")).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(c.queryByRole("progressbar")).toBeNull());
    await expect(c.queryByRole("button", { name: "Cancelar" })).toBeNull();
  },
};

/** **Se cortó la conexión.** El archivo estaba bien, así que no se pide otro: «Enviar de nuevo»
 *  manda el mismo. «Probá con otro» queda para el que fue rechazado. */
export const SeCortoLaConexion: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [cortado, setCortado] = useState(true);
    return (
      <div className="max-w-xl">
        <DropZone
          fileName={cortado ? undefined : "planos_del_taller.pdf"}
          error={cortado ? "Sin conexión con el servidor." : null}
          onFile={() => {}}
          onSendAgain={() => setCortado(false)}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText("El archivo no se envió")).toBeVisible();
    await expect(c.queryByRole("button", { name: "Probá con otro" })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: "Enviar de nuevo" }));
    await expect(await c.findByText("planos_del_taller.pdf")).toBeVisible();
    await expect(c.queryByText("El archivo no se envió")).toBeNull();
  },
};

/** **El rechazado no es el que tiene.** El nombre que acompaña a un rechazo es el del archivo
 *  que no se aceptó: no se dibuja como guardado ni se ofrece quitarlo. El que ya tenía se dice con
 *  `value`. */
export const ElRechazadoNoEsElQueTiene: Story = {
  args: { onFile: () => {} },
  render: () => (
    <div className="max-w-xl">
      <DropZone
        fileName="escaneo_completo.pdf"
        error="El archivo pesa más de 5 MB."
        onFile={() => {}}
        onCancel={() => {}}
        onChooseAnother={() => {}}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText("El archivo pesa más de 5 MB.")).toBeVisible();
    await expect(c.queryByRole("button", { name: "Quitar" })).toBeNull();
    await expect(c.queryByText("escaneo_completo.pdf")).toBeNull();
  },
};

/** **Varios papeles en un formulario.** `size="sm"` es una línea por archivo: cuatro zonas
 *  abiertas se comen la pantalla. */
export const EnUnaLinea: Story = {
  args: { onFile: () => {} },
  render: () => (
    <div className="flex max-w-xl flex-col gap-3">
      <Field label="Factura en PDF">
        <DropZone
          size="sm"
          fileName="factura_proveedor_0418_con_un_nombre_que_no_termina_nunca_de_verdad.pdf"
          fileDetail="214 kB"
          onFile={() => {}}
          onCancel={() => {}}
        />
      </Field>
      <Field label="Packing list en PDF">
        <DropZone size="sm" onFile={() => {}} />
      </Field>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const zonas = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-rac][class*='rounded-box']"),
    ];
    await expect(zonas).toHaveLength(2);
    for (const zona of zonas) {
      await expect(zona.offsetHeight).toBeLessThan(64);
      await expect(zona.scrollWidth).toBeLessThanOrEqual(zona.clientWidth);
    }
  },
};

function Recepcion({ camera }: { camera?: "photo" | "video" | "both" }) {
  const [archivos, setArchivos] = useState<File[]>([]);
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <DropZone
        multiple
        accept="image/*,video/*"
        camera={camera ?? true}
        label="Fotos de lo que llegó. Podés elegirlas o tomarlas acá."
        onFiles={(nuevos) => setArchivos((antes) => [...antes, ...nuevos])}
      />
      <ul aria-label="Tomadas" className="text-meta text-muted">
        {archivos.map((archivo) => (
          <li key={archivo.name}>
            {archivo.name} · {archivo.type}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * **Tomar la foto acá.** La mercadería llegó con una esquina golpeada y la foto se saca en la
 * recepción: la cámara se abre en la misma zona, lo tomado se mira antes de usarlo, y queda lista
 * para la siguiente. En un teléfono el botón abre la cámara del teléfono.
 */
export const TomarUnaFoto: Story = {
  args: { onFile: () => {} },
  render: () => <Recepcion />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const camara = camaraDePrueba("da");
    try {
      await userEvent.click(await canvas.findByRole("button", { name: "Tomar foto" }));
      const tomar = await canvas.findByRole("button", { name: "Tomar foto" });
      await waitFor(() => expect(tomar).not.toHaveAttribute("aria-disabled"));
      /* The first one is taken again: nothing leaves until it is accepted. The cursor goes
         with each step, so the keyboard does it without looking for the button. */
      await expect(tomar).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() =>
        expect(canvas.getByRole("button", { name: "Usar foto" })).toHaveFocus(),
      );
      await userEvent.click(await canvas.findByRole("button", { name: "Repetir" }));
      await expect(
        within(canvas.queryByRole("list", { name: "Tomadas" }) ?? canvasElement).queryByText(
          /image\/jpeg/,
        ),
      ).toBeNull();
      await userEvent.click(canvas.getByRole("button", { name: "Tomar foto" }));
      const foto = await canvas.findByRole("img", { name: "Lo que se tomó" });
      await waitFor(() => expect((foto as HTMLImageElement).naturalWidth).toBe(320));
      await userEvent.click(canvas.getByRole("button", { name: "Usar foto" }));
      /* Ready for the next one, and the camera still on. */
      await waitFor(() =>
        expect(canvas.getByRole("button", { name: "Tomar foto" })).toBeEnabled(),
      );
      await expect(camara.pistas.at(-1)?.readyState).toBe("live");
      await userEvent.click(canvas.getByRole("button", { name: "Cerrar la cámara" }));
      await expect(
        canvas.getByText(/^Foto \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.jpg · image\/jpeg$/),
      ).toBeVisible();
      /* Closed, its light is off and the focus is back on the button that opened it. */
      await expect(camara.pistas.every((pista) => pista.readyState === "ended")).toBe(true);
      await waitFor(() =>
        expect(canvas.getByRole("button", { name: "Tomar foto" })).toHaveFocus(),
      );
    } finally {
      camara.devolver();
    }
  },
};

/** **Un video corto**: se graba, se mira y se usa. `camera="both"` deja elegir. */
export const GrabarUnVideo: Story = {
  args: { onFile: () => {} },
  render: () => <Recepcion camera="both" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const camara = camaraDePrueba("da");
    try {
      await userEvent.click(await canvas.findByRole("button", { name: "Tomar foto" }));
      await userEvent.click(await canvas.findByRole("radio", { name: "Video" }));
      const grabar = await canvas.findByRole("button", { name: "Grabar" });
      await waitFor(() => expect(grabar).not.toHaveAttribute("aria-disabled"));
      await userEvent.click(grabar);
      await expect(await canvas.findByText(/^0:0\d de 2:00$/)).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 600));
      await userEvent.click(canvas.getByRole("button", { name: "Detener" }));
      await userEvent.click(await canvas.findByRole("button", { name: "Usar video" }));
      await userEvent.click(canvas.getByRole("button", { name: "Cerrar la cámara" }));
      await expect(
        canvas.getByText(/^Video .*\.(webm|mp4) · video\/(webm|mp4)$/),
      ).toBeVisible();
    } finally {
      camara.devolver();
    }
  },
};

/** **Un escritorio sin micrófono** graba igual lo que se ve, y se dice que sale sin sonido. */
export const GrabarSinMicrofono: Story = {
  args: { onFile: () => {} },
  render: () => <Recepcion camera="video" />,
  beforeEach: () => camaraDePrueba("da", { microfono: false }).devolver,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Grabar video" }));
    await expect(
      await canvas.findByText("Sin micrófono: el video va a salir sin sonido."),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Grabar" }));
    await expect(await canvas.findByText(/^0:0\d de 2:00$/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Detener" }));
  },
};

let microfono: ReturnType<typeof microfonoDePrueba>;

function Visita() {
  const [archivo, setArchivo] = useState<File | null>(null);
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <DropZone
        camera
        microphone={{ maxSeconds: 90 }}
        label="Cómo quedó la bomba: una foto, o contalo."
        fileName={archivo?.name}
        onCancel={() => setArchivo(null)}
        onFile={setArchivo}
      />
      <output className="text-meta text-muted">{archivo?.type}</output>
    </div>
  );
}

/**
 * **Contarlo en vez de escribirlo.** Quien cierra una visita con las manos ocupadas lo dice en un
 * minuto y lo escribe en diez: por eso iba por chat y el registro no lo tenía. Tocar el botón ya
 * graba; las barras se mueven con la voz, lo grabado se escucha antes de usarlo, y es un archivo
 * más, con su fecha en el nombre.
 */
export const GrabarUnaNotaDeVoz: Story = {
  args: { onFile: () => {} },
  render: () => <Visita />,
  beforeEach: () => {
    microfono = microfonoDePrueba("suena");
    return microfono.devolver;
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const boton = (name: string) => canvas.findByRole("button", { name });
    const apagado = () => microfono.pistas.every((pista) => pista.readyState === "ended");
    await step("tocar graba, y el cursor queda en «Detener»", async () => {
      await userEvent.click(await boton("Grabar una nota de voz"));
      await expect(await canvas.findByText(/^0:0\d de 1:30$/)).toBeVisible();
      await expect(await boton("Detener")).toHaveFocus();
      const grupo = canvas.getByRole("group", { name: "Nota de voz" });
      await waitFor(() =>
        expect(grupo.querySelectorAll('[style*="height"]').length).toBeGreaterThan(3),
      );
    });
    await step("se escucha antes de usarla, y se puede grabar de nuevo", async () => {
      await userEvent.keyboard("{Enter}");
      await waitFor(async () => expect(await boton("Usar la grabación")).toHaveFocus());
      await expect(canvas.getByLabelText("Lo que se grabó")).toBeVisible();
      await expect(apagado()).toBe(true);
      await userEvent.click(await boton("Grabar de nuevo"));
      await waitFor(() => expect(apagado()).toBe(false));
      await waitFor(async () =>
        expect(await boton("Detener")).not.toHaveAttribute("aria-disabled"),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      await userEvent.click(await boton("Detener"));
    });
    await step("usada, es el archivo de la zona", async () => {
      await userEvent.click(await boton("Usar la grabación"));
      await expect(
        await canvas.findByText(/^Nota de voz \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.(webm|m4a)$/),
      ).toBeVisible();
      await expect(canvas.getByText(/^audio\/(webm|mp4)$/)).toBeVisible();
      await expect(apagado()).toBe(true);
    });
    await step("cerrarla sin usar no deja nada, y el foco vuelve", async () => {
      await userEvent.click(await boton("Quitar"));
      await userEvent.click(await boton("Grabar una nota de voz"));
      await canvas.findByText(/^0:0\d de 1:30$/);
      await userEvent.click(await boton("Cerrar el micrófono"));
      await waitFor(async () => expect(await boton("Grabar una nota de voz")).toHaveFocus());
      await expect(apagado()).toBe(true);
      await expect(canvas.queryByText(/^Nota de voz/)).toBeNull();
    });
  },
};

/** **Sola**, sin zona: una pantalla que solo es para contar algo. A los `maxSeconds` se detiene y
 *  guarda lo dicho. */
export const NotaDeVozSola: Story = {
  args: { onFile: () => {} },
  render: () => (
    <div className="max-w-xl">
      <VoiceCapture onCapture={() => {}} onClose={() => {}} maxSeconds={1} />
    </div>
  ),
  beforeEach: () => {
    microfono = microfonoDePrueba("suena");
    return microfono.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Usar la grabación" }),
    ).toBeVisible();
    await expect(microfono.pistas.every((pista) => pista.readyState === "ended")).toBe(true);
  },
};

/** **Una página sin `https`** no tiene micrófono: se dice eso, y no que alguien lo negó. */
export const PaginaSinCifrar: Story = {
  name: "Una página sin https",
  tags: ["!screen"],
  args: { onFile: () => {} },
  render: () => <VoiceCapture onCapture={() => {}} onClose={() => {}} />,
  beforeEach: () => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: undefined,
      configurable: true,
    });
    return () => {
      delete (navigator as { mediaDevices?: unknown }).mediaDevices;
    };
  },
  play: async ({ canvasElement }) => {
    const dicho = await within(canvasElement).findByText(/https/);
    await expect(dicho).toBeVisible();
  },
};

/**
 * **Pase lo que pase, el micrófono se apaga.** Un navegador que lo abre y no puede grabar lo dejaba
 * encendido, con «Detener» en la pantalla y nada que detener.
 */
export const MicrofonoQueNoGraba: Story = {
  name: "Un micrófono que no graba",
  tags: ["!screen"],
  args: { onFile: () => {} },
  render: () => <Visita />,
  beforeEach: () => {
    microfono = microfonoDePrueba("suena");
    const grabadora = window.MediaRecorder;
    window.MediaRecorder = class {
      constructor() {
        throw new DOMException("no", "NotSupportedError");
      }
    } as unknown as typeof MediaRecorder;
    return () => {
      window.MediaRecorder = grabadora;
      microfono.devolver();
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Grabar una nota de voz" }),
    );
    await expect(
      await canvas.findByRole("button", { name: "Probar de nuevo" }),
    ).toBeVisible();
    await expect(microfono.pistas).toHaveLength(1);
    await expect(microfono.pistas[0]!.readyState).toBe("ended");
  },
};

function EnOtroIdioma() {
  const [copia, setCopia] = useState(SPANISH_COPY);
  return (
    <UiCopyProvider copy={copia}>
      <div className="flex max-w-xl flex-col items-start gap-3">
        <VoiceCapture onCapture={() => {}} onClose={() => {}} maxSeconds={90} />
        <Button onClick={() => setCopia(ENGLISH_COPY)}>English</Button>
      </div>
    </UiCopyProvider>
  );
}

/** **Cambiar el idioma a mitad de una grabación** no la empieza de nuevo: la anterior seguía sola,
 *  con el micrófono abierto y sin nadie que la detuviera. */
export const CambiaElIdiomaMientrasGraba: Story = {
  tags: ["!screen"],
  args: { onFile: () => {} },
  render: () => <EnOtroIdioma />,
  beforeEach: () => {
    microfono = microfonoDePrueba("suena");
    return microfono.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/^0:0\d de 1:30$/);
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Detener" })).not.toHaveAttribute(
        "aria-disabled",
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "English" }));
    await expect(await canvas.findByRole("button", { name: "Stop" })).toBeVisible();
    await new Promise((listo) => setTimeout(listo, 300));
    await expect(microfono.pistas).toHaveLength(1);
    await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(microfono.pistas[0]!.readyState).toBe("ended"));
  },
};

/** **No se oye nada**: un micrófono silenciado se dice a los tres segundos, no a los cinco
 *  minutos. */
export const MicrofonoCallado: Story = {
  args: { onFile: () => {} },
  render: () => <Visita />,
  beforeEach: () => {
    microfono = microfonoDePrueba("callado");
    return microfono.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Grabar una nota de voz" }),
    );
    await expect(
      await canvas.findByText(/^No se oye nada\./, undefined, { timeout: 8000 }),
    ).toBeVisible();
  },
};

/** **Sin permiso de micrófono**: qué pasó y qué hacer, y la zona sigue estando. */
export const SinPermisoDeMicrofono: Story = {
  args: { onFile: () => {} },
  render: () => <Visita />,
  beforeEach: () => {
    microfono = microfonoDePrueba("niega");
    return microfono.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Grabar una nota de voz" }),
    );
    await expect(await canvas.findByText("No se pudo abrir el micrófono")).toBeVisible();
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Probar de nuevo" })).toHaveFocus(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Cerrar el micrófono" }));
    await expect(await canvas.findByRole("button", { name: "Elegir archivo" })).toBeVisible();
  },
};

let abierta: ReturnType<typeof camaraDePrueba>;

/** **El formulario se guarda con la cámara abierta**: se apaga, y al volver a editar no se prende
 *  sola. */
export const GuardarConLaCamaraAbierta: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [lee, setLee] = useState(false);
    return (
      <div className="flex max-w-xl flex-col gap-3 rounded-box border border-line bg-surface p-4">
        <DropZone
          mode={lee ? "read" : "edit"}
          camera={{ facing: "user" }}
          label="Foto del documento"
          onFile={() => {}}
        />
        <div>
          <Button onClick={() => setLee(!lee)}>{lee ? "Editar" : "Guardar"}</Button>
        </div>
      </div>
    );
  },
  beforeEach: () => {
    abierta = camaraDePrueba("da");
    return abierta.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Tomar foto" }));
    await waitFor(() => expect(abierta.pistas.at(-1)?.readyState).toBe("live"));
    await userEvent.click(canvas.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(abierta.pistas.at(-1)?.readyState).toBe("ended"));
    await userEvent.click(canvas.getByRole("button", { name: "Editar" }));
    await expect(await canvas.findByRole("button", { name: "Elegir archivo" })).toBeVisible();
    await expect(canvas.queryByLabelText("Lo que ve la cámara")).toBeNull();
  },
};

/** **Dos cámaras web**: la del monitor y la que mira el documento. Ninguna dice para dónde mira;
 *  «Cambiar de cámara» pasa de una a la otra igual. */
export const DosCamaras: Story = {
  args: { onFile: () => {} },
  render: () => (
    <div className="max-w-xl">
      <CameraCapture onCapture={() => {}} onClose={() => {}} />
    </div>
  ),
  beforeEach: () => {
    abierta = camaraDePrueba("da", { camaras: ["monitor", "documento"] });
    return abierta.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const encendidas = () =>
      abierta.pistas
        .filter((pista) => pista.readyState === "live")
        .map((pista) => pista.getSettings().deviceId);
    const cambiar = () => canvas.findByRole("button", { name: "Cambiar de cámara" });
    await userEvent.click(await cambiar());
    await waitFor(() => expect(encendidas()).toEqual(["documento"]));
    await userEvent.click(await cambiar());
    await waitFor(() => expect(encendidas()).toEqual(["monitor"]));
  },
};

/** **Sin permiso**: se dice qué pasó y qué hacer, y elegir un archivo sigue estando. */
export const SinPermisoDeCamara: Story = {
  args: { onFile: () => {} },
  render: () => <Recepcion />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const camara = camaraDePrueba("niega");
    try {
      await userEvent.click(await canvas.findByRole("button", { name: "Tomar foto" }));
      await expect(await canvas.findByText("No se pudo abrir la cámara")).toBeVisible();
      await expect(canvas.getByText(/El navegador no dio permiso/)).toBeVisible();
      await userEvent.click(canvas.getByRole("button", { name: "Cerrar la cámara" }));
      await expect(canvas.getByRole("button", { name: /Elegir archivos/ })).toBeVisible();
    } finally {
      camara.devolver();
    }
  },
};

/** **La cámara sola** (`CameraCapture`), donde la pantalla es sólo la foto: el documento del
 *  cliente en un mostrador. */
export const SoloLaCamara: Story = {
  args: { onFile: () => {} },
  render: function Render() {
    const [estado, setEstado] = useState("");
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <CameraCapture
          facing="user"
          onCapture={(archivo) => setEstado(`Tomada: ${archivo.type}`)}
          onClose={() => setEstado("Cerrada")}
        />
        <p role="status" className="text-meta text-muted">
          {estado}
        </p>
      </div>
    );
  },
  beforeEach: () => {
    const camara = camaraDePrueba("da");
    return camara.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tomar = await canvas.findByRole("button", { name: "Tomar foto" });
    await waitFor(() => expect(tomar).not.toHaveAttribute("aria-disabled"));
    await userEvent.click(tomar);
    await userEvent.click(await canvas.findByRole("button", { name: "Usar foto" }));
    await expect(await canvas.findByText("Tomada: image/jpeg")).toBeVisible();
  },
};
