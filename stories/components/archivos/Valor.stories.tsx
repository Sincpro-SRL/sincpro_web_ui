import {
  type AttachmentFile,
  Attachments,
  downloadFile,
  FilePreviewDialog,
  FileValue,
  List,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { voiceSample } from "../../support/audio";

/**
 * Context: **un archivo como el valor de algo** — la columna «Foto» de una tabla, el campo
 * «Comprobante» de un registro. No es una lista de archivos (`En un mensaje…`), ni la de un
 * registro (`Adjuntos`), ni el archivo entero (`Vista previa`): es UN archivo donde va un valor,
 * reconocible —la foto misma, o el ícono de su tipo— y con su nombre de verdad, no la clave con
 * la que se guardó. El nombre lo baja.
 */
const meta = {
  title: "3 · Componentes/Archivos/Un archivo como valor",
  component: FileValue,
  parameters: {
    docs: {
      description: {
        component:
          "UN archivo como valor. `sm` (por defecto) para la línea de una tabla: la foto chica o el ícono de su tipo, y el nombre. `md` para el campo de un registro: la miniatura, el nombre y debajo su tipo y tamaño. Bajar: `url` → un `<a download>` real; `onDownload(file)` → la aplicación baja por código, ocupado mientras corre. Sin archivo, nada. Dentro de una fila el nombre es un control propio: seguirlo no abre la fila.",
      },
    },
  },
} satisfies Meta<typeof FileValue>;

export default meta;
type Story = StoryObj<typeof meta>;

/* A group photo, inline so the story renders offline. */
const FOTO = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(225 45% 25%)"/><circle cx="20" cy="40" r="8" fill="hsl(40 40% 85%)"/><circle cx="32" cy="36" r="9" fill="hsl(40 30% 75%)"/><circle cx="44" cy="40" r="8" fill="hsl(40 40% 85%)"/><rect x="8" y="48" width="48" height="16" fill="hsl(225 30% 40%)"/></svg>',
)}`;

type Organo = {
  id: string;
  nombre: string;
  foto: AttachmentFile | null;
  reglamento: AttachmentFile | null;
};

const ORGANOS: readonly Organo[] = [
  {
    id: "o1",
    nombre: "Directorio",
    foto: {
      id: "f1",
      name: "Directorio 2026–2028.jpg",
      type: "image/jpeg",
      size: 412_000,
      url: FOTO,
    },
    reglamento: {
      id: "r1",
      name: "Reglamento del Directorio.pdf",
      type: "application/pdf",
      size: 184_320,
    },
  },
  {
    id: "o2",
    nombre: "Tribunal de Honor y Ética Profesional",
    foto: { id: "f2", name: "Tribunal de Honor.jpg", type: "image/jpeg", url: FOTO },
    reglamento: null,
  },
  { id: "o3", nombre: "Consejo Técnico", foto: null, reglamento: null },
];

/**
 * **En una tabla.** La foto de cada órgano chica junto a su nombre de verdad, y el reglamento
 * con el ícono del PDF; donde no hay, nada. Tocar el nombre del archivo lo baja —acá por
 * código, para verlo— y no abre la fila; tocar la fila sí.
 */
export const EnUnaTabla: Story = {
  name: "En una tabla",
  args: { file: null },
  render: function Render() {
    const [hecho, setHecho] = useState("nada todavía");
    return (
      <div className="flex flex-col gap-3">
        <List<Organo>
          items={ORGANOS}
          keyOf={(o) => o.id}
          onOpen={(o) => setHecho(`se abrió «${o.nombre}»`)}
        >
          <List.Table<Organo>
            columns={[
              { id: "nombre", header: "Órgano", value: (o) => o.nombre },
              {
                id: "foto",
                header: "Foto general",
                value: (o) => o.foto?.name ?? "",
                cell: (o) => <FileValue file={o.foto} />,
              },
              {
                id: "reglamento",
                header: "Reglamento",
                value: (o) => o.reglamento?.name ?? "",
                cell: (o) => (
                  <FileValue
                    file={o.reglamento}
                    onDownload={(file) => {
                      downloadFile(new Blob([`Ejemplo: ${file.name}`]), file.name);
                      setHecho(`se bajó «${file.name}»`);
                    }}
                  />
                ),
              },
            ]}
          />
        </List>
        <p className="px-5 text-meta text-muted" aria-live="polite">
          último: <span className="text-ink">{hecho}</span>
        </p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The photo is its real name, a download that keeps it — never the storage's key. */
    const foto = await canvas.findByRole("link", { name: "Directorio 2026–2028.jpg" });
    await expect(foto).toHaveAttribute("download", "Directorio 2026–2028.jpg");
    await expect(foto).toHaveAttribute("href", FOTO);
    /* A file by code: its name downloads it, and the row stays where it is. */
    await userEvent.click(
      canvas.getByRole("button", { name: "Reglamento del Directorio.pdf" }),
    );
    await expect(
      await canvas.findByText("se bajó «Reglamento del Directorio.pdf»"),
    ).toBeVisible();
    /* The row still opens from anywhere else. */
    await userEvent.click(canvas.getByText("Consejo Técnico"));
    await waitFor(() => expect(canvas.getByText("se abrió «Consejo Técnico»")).toBeVisible());
  },
};

/**
 * **En un registro.** El campo de un registro: la miniatura, el nombre y debajo su tipo y
 * tamaño —«JPG · 402 KB»—, lo que distingue la foto del escaneo antes de abrirlo. Sin `url` ni
 * `onDownload`, el nombre se lee y no se baja.
 */
export const EnUnRegistro: Story = {
  name: "En un registro",
  args: { file: null },
  render: () => (
    <dl className="grid max-w-xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 text-body">
      <dt className="text-muted">Foto general</dt>
      <dd>
        <FileValue file={ORGANOS[0]!.foto} size="md" />
      </dd>
      <dt className="text-muted">Reglamento</dt>
      <dd>
        <FileValue file={ORGANOS[0]!.reglamento} size="md" />
      </dd>
      <dt className="text-muted">Acta</dt>
      <dd>
        <FileValue file={null} size="md" />
      </dd>
    </dl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("link", { name: "Directorio 2026–2028.jpg" }),
    ).toBeVisible();
    await expect(canvas.getByText("JPG")).toBeVisible();
    /* Neither a url nor a way to download: read only. */
    await expect(canvas.getByText("Reglamento del Directorio.pdf").tagName).toBe("SPAN");
    await expect(canvas.queryAllByRole("link")).toHaveLength(1);
  },
};

/**
 * **Mirarlo, y no solo bajarlo.** Con `onOpen` el nombre abre el archivo sobre la página
 * (`FilePreviewDialog`): el comprobante, la foto del daño, la llamada con el cliente. Se ve, se
 * cierra y el registro sigue donde estaba; la descarga queda al lado del nombre y en la ventana.
 */
export const SeMiraSinSalirDelRegistro: Story = {
  name: "Se mira sin salir del registro",
  args: { file: null },
  render: function Mirar() {
    const [abierto, setAbierto] = useState<AttachmentFile | null>(null);
    const llamada: AttachmentFile = {
      id: "llamada",
      name: "Llamada con el proveedor.wav",
      type: "audio/wav",
      size: 64_000,
      url: voiceSample(),
    };
    const reglamento: AttachmentFile = {
      id: "sin-direccion",
      name: "Reglamento del Directorio.pdf",
      size: 1_204_000,
    };
    return (
      <>
        <dl className="grid max-w-xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 text-body">
          <dt className="text-muted">Foto general</dt>
          <dd>
            <FileValue file={ORGANOS[0]!.foto} size="md" onOpen={setAbierto} />
          </dd>
          <dt className="text-muted">Llamada</dt>
          <dd>
            <FileValue file={llamada} size="md" onOpen={setAbierto} />
          </dd>
          <dt className="text-muted">Reglamento</dt>
          <dd>
            <FileValue file={reglamento} size="md" onOpen={setAbierto} />
          </dd>
        </dl>
        <FilePreviewDialog file={abierto} onClose={() => setAbierto(null)} />
      </>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    const mirar = async (name: string) => {
      await userEvent.click(await canvas.findByRole("button", { name }));
      const ventana = await pagina.findByRole("dialog", { name });
      await waitFor(() => expect(ventana).toBeVisible());
      return within(ventana);
    };
    const cerrar = async () => {
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
    };
    await step("la foto, y dónde estaba al cerrar", async () => {
      const ventana = await mirar("Directorio 2026–2028.jpg");
      await expect(ventana.getByRole("img", { name: /Directorio 2026/ })).toBeVisible();
      await expect(ventana.getByRole("link", { name: "Descargar" })).toHaveAttribute(
        "download",
        "Directorio 2026–2028.jpg",
      );
      await cerrar();
      await expect(
        canvas.getByRole("button", { name: "Directorio 2026–2028.jpg" }),
      ).toHaveFocus();
    });
    await step("la llamada se escucha ahí", async () => {
      const ventana = await mirar("Llamada con el proveedor.wav");
      await expect(ventana.getByLabelText("Llamada con el proveedor.wav")).toHaveAttribute(
        "controls",
      );
      await cerrar();
    });
    await step("uno sin dirección lo dice, y no ofrece bajarlo", async () => {
      const ventana = await mirar("Reglamento del Directorio.pdf");
      await expect(ventana.getByText(/No hay vista previa/)).toBeVisible();
      await expect(ventana.queryByRole("link")).toBeNull();
      await cerrar();
    });
    /* La descarga sigue al lado de cada uno que se puede bajar. */
    await expect(canvas.getAllByRole("link", { name: "Descargar" })).toHaveLength(2);
  },
};

const papel = (id: string, name: string, color: string): AttachmentFile => ({
  id,
  name,
  type: "image/svg+xml",
  size: 90_000,
  url: `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000" viewBox="0 0 1400 1000"><rect width="1400" height="1000" fill="${color}"/><text x="80" y="520" font-size="90" fill="white">${name}</text></svg>`,
  )}`,
});

/**
 * **Los papeles de una importación, uno tras otro.** Con `files` la ventana dice cuál es de
 * cuántos y pasa al siguiente sin cerrarse: las flechas del pie, ← → y Alt+P / Alt+N. Termina en el
 * último —quien revisa tiene que saber que no hay más— y saltea el que todavía se está subiendo.
 * Las flechas son de la foto cuando está acercada.
 */
export const DeUnoAOtroSinCerrar: Story = {
  name: "De uno a otro sin cerrar",
  args: { file: null },
  render: function Papeles() {
    const [abierto, setAbierto] = useState<AttachmentFile | null>(null);
    const papeles: AttachmentFile[] = [
      papel("factura", "Factura comercial.svg", "steelblue"),
      {
        id: "subiendo",
        name: "Certificado de origen.pdf",
        status: "uploading",
        progress: 40,
      },
      papel("empaque", "Lista de empaque.svg", "seagreen"),
      papel("bl", "Conocimiento de embarque.svg", "indianred"),
    ];
    return (
      <div className="max-w-2xl">
        <Attachments files={papeles} onOpen={setAbierto} />
        <FilePreviewDialog
          file={abierto}
          files={papeles}
          onOpen={setAbierto}
          onClose={() => setAbierto(null)}
        />
      </div>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    const viendo = (name: string, lugar: string) =>
      waitFor(async () => {
        const ventana = pagina.getByRole("dialog", { name });
        await expect(ventana).toBeVisible();
        await expect(within(ventana).getByText(lugar)).toBeVisible();
      });
    const boton = (name: RegExp) => pagina.getByRole("button", { name });
    await step("dice cuál es de cuántos, sin contar el que se está subiendo", async () => {
      await userEvent.click(await canvas.findByRole("button", { name: /Factura comercial/ }));
      await viendo("Factura comercial.svg", "1 / 3");
      await expect(boton(/Archivo anterior/)).toHaveAttribute("aria-disabled", "true");
    });
    await step("con el botón y con las flechas", async () => {
      await userEvent.click(boton(/Archivo siguiente/));
      await viendo("Lista de empaque.svg", "2 / 3");
      // El foco queda en la flecha: cuál es se anuncia.
      await expect(
        pagina.getByRole("dialog").querySelector("[aria-live].sr-only"),
      ).toHaveTextContent("Lista de empaque.svg");
      await userEvent.keyboard("{ArrowRight}");
      await viendo("Conocimiento de embarque.svg", "3 / 3");
      // En el último se termina: no vuelve a empezar.
      const siguiente = boton(/Archivo siguiente/);
      await expect(siguiente).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(siguiente);
      // Y el foco no se pierde: sin él, Escape no cerraba la ventana.
      await expect(siguiente).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await viendo("Conocimiento de embarque.svg", "3 / 3");
      await userEvent.keyboard("{Alt>}p{/Alt}");
      await viendo("Lista de empaque.svg", "2 / 3");
    });
    await step("con la foto acercada, las flechas son de la foto", async () => {
      await userEvent.click(boton(/Tamaño real/));
      const foto = pagina.getByRole("group", { name: "Vista previa" });
      await waitFor(() => expect(foto.scrollWidth).toBeGreaterThan(foto.clientWidth + 1));
      foto.focus();
      await userEvent.keyboard("{ArrowRight}");
      await viendo("Lista de empaque.svg", "2 / 3");
    });
    await step("al cerrar se vuelve a la lista", async () => {
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
    });
  },
};

/** A cuáles se pasó sin cerrar la ventana. */
const pasados: string[] = [];

/**
 * **La misma foto dada dos veces** son dos archivos con una dirección. La ventana los reconoce por
 * su `id`: antes, del segundo volvía siempre al primero y nunca llegaba al que seguía. Y mientras se
 * cierra ya no pasa de uno a otro: la flecha apretada en ese instante la volvía a abrir.
 */
export const LaMismaDosVeces: Story = {
  name: "La misma dos veces",
  tags: ["!screen"],
  args: { file: null },
  render: function Repetida() {
    const [abierto, setAbierto] = useState<AttachmentFile | null>(null);
    const foto = papel("a", "Bulto 1.svg", "steelblue");
    const fotos: AttachmentFile[] = [
      foto,
      { ...foto, id: "b", name: "Bulto 1 bis.svg" },
      papel("c", "Bulto 2.svg", "seagreen"),
    ];
    return (
      <div className="max-w-2xl">
        <Attachments files={fotos} onOpen={setAbierto} />
        <FilePreviewDialog
          file={abierto}
          files={fotos}
          onOpen={(foto) => {
            pasados.push(foto.name);
            setAbierto(foto);
          }}
          onClose={() => setAbierto(null)}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pagina = within(canvasElement.ownerDocument.body);
    const viendo = (name: string, lugar: string) =>
      waitFor(async () => {
        const ventana = pagina.getByRole("dialog", { name });
        await expect(ventana).toBeVisible();
        await expect(within(ventana).getByText(lugar)).toBeVisible();
      });
    pasados.length = 0;
    await userEvent.click(await canvas.findByRole("button", { name: "Bulto 1.svg" }));
    await viendo("Bulto 1.svg", "1 / 3");
    await userEvent.keyboard("{ArrowRight}");
    await viendo("Bulto 1 bis.svg", "2 / 3");
    await userEvent.keyboard("{ArrowRight}");
    await viendo("Bulto 2.svg", "3 / 3");
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{ArrowLeft}{Alt>}p{/Alt}");
    await expect(pasados).toEqual(["Bulto 1 bis.svg", "Bulto 2.svg"]);
    await waitFor(() => expect(pagina.queryByRole("dialog")).toBeNull());
  },
};

/** **Una foto que el navegador no dibuja** (la de un iPhone): en la fila queda el ícono de lo que
 *  es, no el de una imagen rota. */
export const FotoQueNoSeDibuja: Story = {
  args: { file: { id: "heic", name: "IMG_4083.heic", url: "data:image/heic;base64,AAAA" } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector("img")).toBeNull());
    await expect(canvasElement.querySelector("[data-ui='file-value'] svg")).not.toBeNull();
    await expect(within(canvasElement).getByText("IMG_4083.heic")).toBeVisible();
  },
};

/** **La ventana de una fila no es la fila**: lo que se aprieta en ella no abre el registro que
 *  está detrás. */
export const LaVentanaDeUnaFila: Story = {
  name: "La ventana de una fila",
  tags: ["!screen"],
  args: { file: null },
  render: function Render() {
    const [abiertos, setAbiertos] = useState(0);
    const [visto, setVisto] = useState<AttachmentFile | null>(null);
    return (
      <>
        <output aria-label="Registros abiertos">{abiertos}</output>
        <List<Organo>
          items={ORGANOS.slice(0, 1)}
          keyOf={(o) => o.id}
          onOpen={() => setAbiertos((veces) => veces + 1)}
        >
          <List.Table<Organo>
            columns={[
              { id: "nombre", header: "Órgano", value: (o) => o.nombre },
              {
                id: "foto",
                header: "Foto general",
                value: (o) => o.foto?.name ?? "",
                cell: (o) => (
                  <>
                    <FileValue file={o.foto} onOpen={setVisto} />
                    <FilePreviewDialog file={visto} onClose={() => setVisto(null)} />
                  </>
                ),
              },
            ]}
          />
        </List>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const abiertos = canvasElement.querySelector("[aria-label='Registros abiertos']");
    await userEvent.click(
      await canvas.findByRole("button", { name: "Directorio 2026–2028.jpg" }),
    );
    const ventana = await within(document.body).findByRole("dialog");
    await userEvent.click(within(ventana).getByRole("img", { name: /Directorio/ }));
    await expect(abiertos).toHaveTextContent("0");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(ventana).not.toBeInTheDocument());
    await expect(abiertos).toHaveTextContent("0");
    await userEvent.click(canvas.getByText(ORGANOS[0]!.nombre));
    await expect(abiertos).toHaveTextContent("1");
  },
};
