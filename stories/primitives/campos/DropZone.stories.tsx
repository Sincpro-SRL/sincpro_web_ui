import { DropZone, Field } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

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
            onRetry={() => setEstado({ kind: "idle" })}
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
          onRetry={() => {}}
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
        onRetry={() => {}}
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
