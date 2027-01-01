import { Button, FilePreview, type PreviewFile, ToastProvider } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { voiceSample } from "../../support/audio";
import { onSlowPage } from "../../support/hydrate";
import { neverWith, without } from "../../support/oldBrowser";

/**
 * Context: **la vista previa del archivo**, el paso que sigue a `Attachments`: la lista dice
 * dónde abrir, y la aplicación monta esto —en un peek, al costado o en un modal del
 * espacio de trabajo— para ver el archivo sin salir del registro. El renderizador lo elige el
 * tipo: imagen, PDF (pdf.js, con zoom, recién cuando se abre), markdown, texto, y para lo demás
 * no se finge una vista: se dice y queda la descarga.
 */
const meta = {
  title: "3 · Componentes/Archivos/Vista previa · el archivo mismo",
  component: FilePreview,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "El archivo dibujado según su tipo: imagen con tamaño ajustado o real, PDF con páginas, zoom, ajuste y giro, markdown y texto (hasta 1 MB), y para el resto, la descarga. La descarga está siempre: es un enlace real.",
      },
    },
  },
  render: (args) => <FilePreview {...args} />,
  decorators: [
    (Story) => (
      <ToastProvider>
        <div className="mx-auto flex h-[calc(100dvh-4rem)] max-h-[52rem] min-h-[32rem] w-full max-w-3xl flex-col">
          <Story />
        </div>
      </ToastProvider>
    ),
  ],
} satisfies Meta<typeof FilePreview>;

export default meta;
type Story = StoryObj<typeof meta>;

const IMAGEN =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="#e9e4da"/><rect x="60" y="60" width="520" height="300" rx="12" fill="#c9a24a" opacity="0.55"/><text x="320" y="220" font-family="sans-serif" font-size="34" text-anchor="middle" fill="#1a1714">Recibo escaneado</text></svg>',
  );

const PDF = new URL("../../support/factura-muestra.pdf", import.meta.url).href;
const MARKDOWN = new URL("../../support/nota-muestra.md", import.meta.url).href;
const TEXTO = new URL("../../support/ejemplo-muestra.txt", import.meta.url).href;

const archivo = (
  over: Partial<PreviewFile> & Pick<PreviewFile, "name" | "url">,
): PreviewFile => ({
  size: 184_320,
  ...over,
});

export const Imagen: Story = {
  args: { file: archivo({ name: "recibo-0418.svg", url: IMAGEN, type: "image/svg+xml" }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* It fades in once it is loaded: asked once, a busy machine finds it still transparent. */
    await waitFor(() =>
      expect(canvas.getByRole("img", { name: "recibo-0418.svg" })).toBeVisible(),
    );
    await expect(canvas.getByRole("link", { name: "Descargar" })).toHaveAttribute(
      "download",
      "recibo-0418.svg",
    );
    /* A drawing can carry programs: it is looked at here, and never opened by itself. */
    await expect(canvas.queryByRole("link", { name: /Abrir/ })).toBeNull();
  },
};

/** **Un PDF**: páginas, zoom, ajuste al pane, tamaño real y un cuarto de giro. El texto se puede
 *  seleccionar; «Abrir» lo deja en el visor del navegador. */
export const PDFPaginado: Story = {
  args: {
    file: archivo({
      name: "factura-0418.pdf",
      url: PDF,
      type: "application/pdf",
      size: 1024,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* pdf.js arrives as its own chunk the first time: the wait is for the chunk, not for a render bug. */
    await expect(
      await canvas.findByText(/Página 1 de 2/, {}, { timeout: 10000 }),
    ).toBeVisible();
    /* pdf.js paints the page after the count: wait for it, so no update outlives the story. */
    await waitFor(() => expect(canvasElement.querySelector("canvas")).not.toBeNull(), {
      timeout: 10000,
    });
    await waitFor(() => expect(canvasElement.querySelector(".textLayer")).not.toBeNull(), {
      timeout: 10000,
    });
    await expect(canvas.getByRole("button", { name: "Ajustar al ancho" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const before = canvas.getByText(/^\d+%$/).textContent;
    await userEvent.click(canvas.getByRole("button", { name: "Acercar" }));
    await waitFor(() => expect(canvas.getByText(/^\d+%$/).textContent).not.toBe(before));
    await userEvent.click(canvas.getByRole("button", { name: "Tamaño real" }));
    await expect(canvas.getByText("100%")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Girar" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Abrir" })).toHaveAttribute(
      "target",
      "_blank",
    );
    /* Leave the story as it opens: fitted to the pane, not at the size the clicks just tried. */
    await userEvent.click(canvas.getByRole("button", { name: "Ajustar al ancho" }));
    await expect(canvas.getByRole("button", { name: "Ajustar al ancho" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  },
};

export const Markdown: Story = {
  args: { file: archivo({ name: "nota-conciliacion.md", url: MARKDOWN }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole(
        "document",
        { name: "nota-conciliacion.md" },
        { timeout: 10000 },
      ),
    ).toBeVisible();
  },
};

export const Texto: Story = {
  args: { file: archivo({ name: "sincronizacion.log", url: TEXTO, type: "text/plain" }) },
  play: async ({ canvasElement }) => {
    /* The text is fetched after the first paint: the story waits for it, so the update
       lands inside this story and not inside the next one. */
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(/Conectado al ERP/, {}, { timeout: 10000 }),
    ).toBeVisible();
  },
};

/** Un archivo que no tiene vista previa honesta: se dice, y queda la descarga. */
export const SinVistaPrevia: Story = {
  args: { file: archivo({ name: "respaldo-2026.zip", url: TEXTO }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/no hay vista previa/i)).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Descargar" })).toBeVisible();
  },
};

/* Empty media, inline: the story renders offline and the smoke test never waits on a file. */
const VIDEO = "data:video/mp4;base64,AAAAIGZ0eXBpc29t";
const AUDIO = "data:audio/mpeg;base64,SUQzBAAAAAAA";

/** **Un video**: el reproductor del navegador, con sus controles y la portada del servidor. */
export const Video: Story = {
  args: { file: archivo({ name: "asamblea-2026.mp4", url: VIDEO, type: "video/mp4" }) },
  play: async ({ canvasElement }) => {
    const video = canvasElement.querySelector("video");
    await expect(video).not.toBeNull();
    await expect(video?.controls).toBe(true);
    await expect(video?.getAttribute("aria-label")).toBe("asamblea-2026.mp4");
  },
};

/** **Un audio**: el reproductor del navegador, a lo ancho de una línea de lectura. */
export const Audio: Story = {
  args: { file: archivo({ name: "mensaje-directiva.mp3", url: AUDIO }) },
  play: async ({ canvasElement }) => {
    const audio = canvasElement.querySelector("audio");
    await expect(audio?.controls).toBe(true);
  },
};

/** **Un documento de Office**: lo dibuja bien sólo su programa — la tarjeta dice cuál, y se
 *  abre o se descarga. */
export const Office: Story = {
  args: { file: archivo({ name: "planilla-costos.xlsx", url: TEXTO }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Hoja de cálculo")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Abrir" })).toHaveAttribute(
      "target",
      "_blank",
    );
    await expect(canvas.getByRole("link", { name: "Descargar" })).toBeVisible();
  },
};

/* A photo of an invoice taken on its side: 1200 × 800, its number in small print. */
const DE_COSTADO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="hsl(30 15% 70%)"/><g transform="translate(150 700) rotate(-90)"><rect width="600" height="900" fill="hsl(0 0% 100%)"/><text x="40" y="80" font-family="sans-serif" font-size="40" fill="hsl(20 10% 15%)">FACTURA</text><text x="40" y="130" font-family="monospace" font-size="16" fill="hsl(20 10% 15%)">Nº 000418 · Serie B-77120</text></g></svg>',
  );

/**
 * **La foto de una factura, tomada de costado**: se gira, se acerca y se arrastra para leer el
 * número. Con el teclado: `+` y `−`, `0` la muestra entera, `R` la gira. Girar es de la vista: el
 * archivo no cambia.
 */
export const FotoDeCostado: Story = {
  args: {
    file: archivo({ name: "factura-0418.jpg", url: DE_COSTADO, type: "image/svg+xml" }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const foto = canvas.getByRole("img", { name: "factura-0418.jpg" });
    const porcentaje = () => Number(canvas.getByText(/^\d+%$/).textContent?.replace("%", ""));
    const pane = canvas.getByRole("group", { name: "Vista previa" });
    /* Whole: nothing to scroll. */
    await waitFor(() => expect(porcentaje()).toBeLessThan(100));
    await expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth);
    const ancha = foto.getBoundingClientRect();
    await expect(ancha.width).toBeGreaterThan(ancha.height);
    await userEvent.click(canvas.getByRole("button", { name: "Girar" }));
    const alta = foto.getBoundingClientRect();
    await expect(alta.height).toBeGreaterThan(alta.width);
    /* Still whole once turned: it is fitted by the side it now has. */
    await expect(pane.scrollHeight).toBeLessThanOrEqual(pane.clientHeight + 1);
    await userEvent.click(canvas.getByRole("button", { name: "Tamaño real" }));
    await expect(canvas.getByText("100%")).toBeVisible();
    await expect(pane.scrollHeight).toBeGreaterThan(pane.clientHeight);
    /* Dragged with the mouse, as a map. */
    const caja = pane.getBoundingClientRect();
    const en = (x: number, y: number) => ({
      target: pane,
      coords: { clientX: caja.left + x, clientY: caja.top + y },
    });
    await userEvent.pointer([
      { keys: "[MouseLeft>]", ...en(200, 200) },
      en(200, 120),
      { keys: "[/MouseLeft]" },
    ]);
    await expect(pane.scrollTop).toBe(80);
    pane.focus();
    await userEvent.keyboard("0");
    await waitFor(() => expect(porcentaje()).toBeLessThan(100));
    await userEvent.keyboard("rrr");
    await waitFor(() =>
      expect(foto.getBoundingClientRect().width).toBeCloseTo(ancha.width, 0),
    );
  },
};

/** **Una foto que este navegador no dibuja** (HEIC, fuera de Safari): se dice, y se descarga. */
export const FotoQueNoSeDibuja: Story = {
  args: {
    file: archivo({
      name: "IMG_4083.heic",
      url: "data:image/heic;base64,AAAA",
      type: "image/heic",
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/no hay vista previa/i)).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Descargar" })).toBeVisible();
  },
};

/** **Una grabación con sus momentos**: la vista previa dibuja lo que el equipo anotó. */
export const GrabacionConMomentos: Story = {
  args: {
    file: archivo({
      name: "llamada-0418.wav",
      url: voiceSample(6),
      moments: [{ id: "1", at: 2, label: "Confirma la entrega" }],
    }),
    onAddMoment: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("list", { name: "Momentos" }, { timeout: 10000 }),
    ).toHaveTextContent("0:02Confirma la entrega");
    await expect(canvas.getByRole("button", { name: "Anotar en 0:00" })).toBeVisible();
  },
};

/** **De un archivo al siguiente sin cerrar**: lo que falló en uno —o lo que se le estaba
 *  anotando— no pasa al otro. */
export const PasarAlSiguiente: Story = {
  args: { file: archivo({ name: "falta.txt", url: "data:invalid" }) },
  render: function Render() {
    const [cual, setCual] = useState(0);
    const archivos: readonly PreviewFile[] = [
      { name: "falta.txt", url: "/no-existe-en-ningun-lado.txt?x=1", type: "text/plain" },
      { name: "nota.txt", url: "data:text/plain,Entregar%20el%20jueves", type: "text/plain" },
      { name: "Reglamento.pdf" },
    ];
    return (
      <div className="flex h-96 flex-col gap-3">
        <div>
          <Button onClick={() => setCual(cual + 1)}>Siguiente</Button>
        </div>
        <FilePreview file={archivos[cual]!} />
      </div>
    );
  },
  beforeEach: () => {
    const pedir = window.fetch;
    window.fetch = (input, init) =>
      String(input).includes("no-existe")
        ? Promise.resolve(new Response("", { status: 404 }))
        : pedir(input, init);
    return () => {
      window.fetch = pedir;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("HTTP 404")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Siguiente" }));
    await expect(await canvas.findByText("Entregar el jueves")).toBeVisible();
    await expect(canvas.queryByText("HTTP 404")).toBeNull();
    /* An attachment still going up: nothing to draw nor to download, and it is said. */
    await userEvent.click(canvas.getByRole("button", { name: "Siguiente" }));
    await expect(await canvas.findByText(/No hay vista previa/)).toBeVisible();
    await expect(canvas.queryByRole("link", { name: "Descargar" })).toBeNull();
  },
};

/** **Una foto que falló antes de que la página despertara**: la dibujó el servidor, y React llegó
 *  después del aviso. Se dice igual. */
export const FotoArmadaPorElServidor: Story = {
  args: {
    file: archivo({ name: "IMG_4083.heic", url: "data:image/heic;base64,AAAA" }),
  },
  render: () => <div data-hueco className="h-64" />,
  play: async ({ canvasElement, args }) => {
    const hueco = canvasElement.querySelector<HTMLElement>("[data-hueco]")!;
    await onSlowPage(
      hueco,
      <FilePreview {...args} />,
      () => hueco.querySelector("img")?.complete === true,
      async () => {
        await expect(
          await within(canvasElement).findByText(/No hay vista previa/),
        ).toBeInTheDocument();
      },
    );
    hueco.textContent = "La vista previa lo dijo.";
  },
};

/** **Un PDF que ya no está**: se dice ahí mismo, con la descarga al lado. Lo que lo rodea —el
 *  registro, la fila— sigue en la pantalla. */
export const PDFQueNoCarga: Story = {
  name: "Un PDF que no carga",
  tags: ["!screen"],
  args: {
    file: archivo({
      name: "factura-0419.pdf",
      url: "data:application/pdf;base64,bm8gZXMgdW4gUERG",
      type: "application/pdf",
    }),
  },
  render: (args) => (
    <>
      <p>Factura 0419</p>
      <FilePreview {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("No se pudo mostrar el archivo.", undefined, {
        timeout: 15000,
      }),
    ).toBeVisible();
    await expect(canvas.getByText("Factura 0419")).toBeVisible();
    await expect(canvas.getAllByRole("link", { name: "Descargar" })[0]).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Abrir" })).toBeVisible();
  },
};

/** **Un PDF en un navegador del año pasado** —un iPhone que no se actualizó—: a la página le faltan
 *  tres funciones que pdf.js usa. Se completan, y el PDF se ve igual. */
export const PDFEnUnNavegadorDelAnioPasado: Story = {
  name: "Un PDF en un navegador del año pasado",
  tags: ["!screen"],
  args: PDFPaginado.args,
  beforeEach: () => without(Map.prototype, "getOrInsertComputed"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The words of the page: they come once it is drawn. */
    await waitFor(
      () => expect(canvasElement.querySelector(".textLayer span")).not.toBeNull(),
      { timeout: 10000 },
    );
    await expect(canvas.getByText(/Página 1 de 2/)).toBeVisible();
    await expect(canvasElement.querySelector("canvas")).not.toBeNull();
  },
};

/** **Un PDF en un navegador viejo.** Al que le falta más, pdf.js no le arranca: se dice en el lugar
 *  del archivo y «Abrir» lo deja en el visor del propio navegador. Lo que lo rodea —el registro,
 *  sus botones— sigue en la pantalla. */
export const PDFEnUnNavegadorViejo: Story = {
  name: "Un PDF en un navegador viejo",
  tags: ["!screen"],
  args: PDFPaginado.args,
  beforeEach: () => neverWith(Map.prototype, "getOrInsertComputed"),
  render: (args) => (
    <>
      <p>Factura 0418</p>
      <FilePreview {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("No se pudo mostrar el archivo.", undefined, {
        timeout: 15000,
      }),
    ).toBeVisible();
    await expect(canvas.getByText("Factura 0418")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Abrir" })).toHaveAttribute("href", PDF);
    await expect(canvas.getByRole("link", { name: "Descargar" })).toBeVisible();
  },
};
