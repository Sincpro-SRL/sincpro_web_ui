import { type AttachmentFile, Attachments, ToastProvider } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **los archivos de un registro** — el clip de Odoo. Por cada archivo, lo que se busca
 * en este orden: cuál es (el tipo y, si es una imagen, la imagen), cuánto pesa, quién lo subió
 * y cuándo, y qué se hace con él: abrirlo, bajarlo, sacarlo.
 *
 * web-ui lista; la aplicación sube y abre. `onAdd` le pasa los `File` y la aplicación contesta
 * poniéndolos en `files` con su estado —subiendo con su avance, falló con su frase—. Abrir es
 * `onOpen(file)`: el espacio de trabajo decide dónde (vista previa, al costado, otra pestaña),
 * como con un registro. Quitar no pregunta: se quita, y el aviso ofrece «Deshacer».
 */
const meta = {
  title: "3 · Componentes/Archivos/Adjuntos · los archivos del registro",
  component: Attachments,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Los archivos de un registro: el tipo (o la miniatura de una imagen), el nombre, el peso, quién lo subió y cuándo. Abrir se le avisa a la aplicación (`onOpen`), que decide dónde; bajar es un enlace de verdad. Se agrega soltando, pegando o eligiendo; la subida y la falla son estados que pone la aplicación. Quitar no pregunta: el aviso ofrece «Deshacer». En lectura, sin agregar ni quitar.",
      },
    },
  },
} satisfies Meta<typeof Attachments>;

export default meta;
type Story = StoryObj<typeof meta>;

/* A photo of a signed delivery note, inline so the story renders offline. */
const REMITO = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(40 40% 92%)"/><rect x="16" y="10" width="32" height="44" rx="2" fill="hsl(0 0% 100%)" stroke="hsl(40 20% 60%)"/><path d="M22 22h20M22 28h20M22 34h12" stroke="hsl(40 20% 60%)" stroke-width="2"/><path d="M22 46c4-6 8 2 12-3s6 2 8 0" stroke="hsl(220 60% 40%)" stroke-width="2" fill="none"/></svg>',
)}`;

/* A download that works offline: the browser saves this text with the file's name. */
const sample = (name: string) =>
  `data:text/plain;charset=utf-8,${encodeURIComponent(`Archivo de ejemplo: ${name}`)}`;

const NOW = new Date("2026-11-04T12:00:00-04:00");

/* The files of ONE purchase: OC/2026/0418, to Importadora y Exportadora del Oriente. */
const COMPRA: readonly AttachmentFile[] = [
  {
    id: "a1",
    name: "Factura proveedor 0418.pdf",
    size: 1_258_291,
    type: "application/pdf",
    url: sample("Factura proveedor 0418.pdf"),
    by: "Carla Rojas",
    at: "2026-11-04T10:12:00-04:00",
  },
  {
    id: "a2",
    name: "Remito firmado.jpg",
    size: 348_160,
    type: "image/jpeg",
    url: REMITO,
    by: "Josefa Muñoz",
    at: "2026-11-03T17:40:00-04:00",
  },
  {
    id: "a3",
    name: "Detalle de importación — partidas arancelarias octubre 2026 (versión revisada por aduana).xlsx",
    size: 86_528,
    url: sample("Detalle de importación.xlsx"),
    by: "Andrés Gutiérrez",
    at: "2026-10-21T09:05:00-04:00",
  },
  {
    id: "a4",
    name: "Contrato marco.docx",
    size: 52_224,
    url: sample("Contrato marco.docx"),
    by: "Carla Rojas",
    at: "2026-09-30T15:00:00-04:00",
  },
];

/** The application's side: it «uploads» what is dropped, and answers with the state. */
function useAttachments(initial: readonly AttachmentFile[]) {
  const [files, setFiles] = useState<readonly AttachmentFile[]>(initial);
  const [opened, setOpened] = useState<string | null>(null);

  /* Each upload advances a quarter every 300 ms; a file over 20 MB fails, as a server
     with that limit would answer. */
  const uploading = files.some((f) => f.status === "uploading");
  useEffect(() => {
    if (!uploading) return;
    const timer = setTimeout(() => {
      setFiles((all) =>
        all.map((f) => {
          if (f.status !== "uploading") return f;
          const progress = (f.progress ?? 0) + 25;
          if (progress < 100) return { ...f, progress };
          if ((f.size ?? 0) > 20 * 1024 * 1024) {
            return {
              ...f,
              status: "failed",
              error: "El archivo pesa más de 20 MB, el límite de esta empresa.",
            };
          }
          return { ...f, status: "ready", progress: undefined, at: new Date() };
        }),
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [files, uploading]);

  return {
    files,
    opened,
    onAdd: (added: File[]) =>
      setFiles((all) => [
        ...all,
        ...added.map((file): AttachmentFile => ({
          id: `${file.name}-${file.lastModified}-${Math.random()}`,
          name: file.name,
          size: file.size,
          type: file.type,
          url: URL.createObjectURL(file),
          by: "Andrés Gutiérrez",
          status: "uploading",
          progress: 0,
        })),
      ]),
    onRemove: (file: AttachmentFile) =>
      setFiles((all) => all.filter((f) => f.id !== file.id)),
    onRestore: (file: AttachmentFile, index: number) =>
      setFiles((all) => [...all.slice(0, index), file, ...all.slice(index)]),
    onRetry: (file: AttachmentFile) =>
      setFiles((all) =>
        all.map((f) =>
          f.id === file.id ? { ...f, status: "uploading", progress: 0, size: 1024 } : f,
        ),
      ),
    onOpen: (file: AttachmentFile) => setOpened(file.name),
  };
}

function Card({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <div className="min-h-screen bg-ground p-8">
        <div className="mx-auto flex max-w-(--container-sheet) flex-col gap-4 rounded-box border border-line bg-surface p-6">
          {children}
        </div>
      </div>
    </ToastProvider>
  );
}

/**
 * **Los adjuntos de una compra.** Tocá un nombre para abrirlo (acá la «aplicación» sólo
 * escribe cuál abrió; en el espacio de trabajo se abre donde decida composer). El ↓ lo baja.
 * La papelera lo quita al instante y el aviso ofrece «Deshacer»; el foco pasa a la papelera
 * del siguiente, así se limpian varios con el teclado. Soltá un archivo, pegalo o elegilo: sube
 * con su barra y queda en la lista.
 */
export const DeUnaCompra: Story = {
  args: { files: COMPRA },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);

    /* Open: the application hears which file, and decides where. */
    await userEvent.click(canvas.getByRole("button", { name: "Factura proveedor 0418.pdf" }));
    await expect(canvas.getByText("Se abrió «Factura proveedor 0418.pdf»")).toBeVisible();

    /* Remove: gone at once, the focus on the next trash, and the notice undoes it. */
    await userEvent.click(canvas.getAllByRole("button", { name: "Quitar el archivo" })[0]!);
    await waitFor(() =>
      expect(
        canvas.queryByRole("button", { name: "Factura proveedor 0418.pdf" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        canvas.getAllByRole("button", { name: "Quitar el archivo" })[0],
      ),
    );
    await userEvent.click(await page.findByRole("button", { name: "Deshacer" }));
    await expect(
      await canvas.findByRole("button", { name: "Factura proveedor 0418.pdf" }),
    ).toBeVisible();

    /* Add: the chosen file reaches the application, which shows it uploading. */
    const input = canvasElement.querySelector<HTMLInputElement>('input[type="file"]');
    await expect(input).not.toBeNull();
    await userEvent.upload(
      input!,
      new File(["acta"], "Acta de entrega.pdf", { type: "application/pdf" }),
    );
    await expect(await canvas.findByText("Acta de entrega.pdf")).toBeVisible();
  },
  render: function Render() {
    const { opened, ...state } = useAttachments(COMPRA);
    return (
      <Card>
        <Attachments {...state} now={NOW} />
        <p className="text-meta text-muted" aria-live="polite">
          {opened === null ? "Todavía no se abrió ningún archivo." : `Se abrió «${opened}»`}
        </p>
      </Card>
    );
  },
};

/**
 * **Subiendo y con error.** Los estados los pone la aplicación, porque son lo que hace el
 * servidor: una subida con su barra (y una que todavía no sabe cuánto falta), una que se cortó,
 * con «Reintentar», y una que el servidor no acepta: mandarla de nuevo no la achica, y no se ofrece
 * (`retryable: false`). Mientras sube no se baja ni se abre; sacarla cancela, y no hay nada que
 * deshacer.
 */
export const SubiendoYConError: Story = {
  args: { files: [] },
  render: function Render() {
    /* Still on purpose: no timer, so the bars stay where the story shows them. */
    const [files, setFiles] = useState<readonly AttachmentFile[]>([
      COMPRA[0]!,
      {
        id: "u1",
        name: "Extracto bancario octubre.xlsx",
        size: 412_000,
        status: "uploading",
        progress: 40,
        by: "Andrés Gutiérrez",
      },
      { id: "u2", name: "Escaneo de la póliza.pdf", status: "uploading" },
      {
        id: "f1",
        name: "Video de la descarga en almacén.mp4",
        size: 48 * 1024 * 1024,
        status: "failed",
        error: "El archivo pesa más de 20 MB, el límite de esta empresa.",
        retryable: false,
      },
      {
        id: "f2",
        name: "Remito firmado.jpg",
        size: 240_000,
        status: "failed",
        error: "Se cortó la conexión.",
      },
    ]);
    return (
      <Card>
        <Attachments
          files={files}
          onRemove={(file) => setFiles((all) => all.filter((f) => f.id !== file.id))}
          onRestore={(file, index) =>
            setFiles((all) => [...all.slice(0, index), file, ...all.slice(index)])
          }
          onRetry={(file) =>
            setFiles((all) =>
              all.map((f) => (f.id === file.id ? { ...f, status: "uploading" } : f)),
            )
          }
          onOpen={() => {}}
          now={NOW}
        />
      </Card>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const reintentar = canvas.getByRole("button", { name: "Reintentar" });
    await expect(reintentar).toHaveAccessibleDescription("Remito firmado.jpg");
    await userEvent.click(reintentar);
    await expect(
      await canvas.findByRole("progressbar", { name: /Remito firmado/ }),
    ).toBeVisible();
    await expect(canvas.getByText(/pesa más de 20 MB/)).toBeVisible();
  },
};

/**
 * **Una compra ya recibida.** En lectura (el formulario o `mode="read"`) los archivos se ven,
 * se abren y se bajan, pero no se agregan ni se quitan: no hay zona para soltar ni papelera.
 */
export const Lectura: Story = {
  args: { files: COMPRA, mode: "read", now: NOW, onOpen: () => {} },
  render: (args) => (
    <Card>
      <Attachments {...args} />
    </Card>
  ),
};

/**
 * **Sin archivos.** Para editar, la zona misma lo dice y ofrece el gesto; en lectura, una frase
 * — la del sistema, o la de la pantalla cuando sabe decir algo más cercano a lo suyo.
 */
export const SinArchivos: Story = {
  args: { files: [] },
  render: function Render() {
    const state = useAttachments([]);
    return (
      <Card>
        <Attachments files={state.files} onAdd={state.onAdd} onRemove={state.onRemove} />
        <Attachments
          files={[]}
          mode="read"
          empty="Esta compra todavía no tiene la factura del proveedor."
        />
      </Card>
    );
  },
};

const foto = (tono: number, forma: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="hsl(${tono} 30% 82%)"/><rect x="90" y="80" width="220" height="150" fill="hsl(${tono} 35% 58%)"/>${forma}</svg>`,
  )}`;

const RECEPCION: readonly AttachmentFile[] = [
  {
    id: "r1",
    name: "IMG_4081.jpg",
    size: 2_411_724,
    type: "image/jpeg",
    url: foto(30, '<path d="M90 80l220 150" stroke="hsl(10 60% 35%)" stroke-width="6"/>'),
    by: "Rosa Lima",
    at: "2026-11-04T09:20:00-04:00",
  },
  {
    id: "r2",
    name: "IMG_4082.jpg",
    size: 2_102_330,
    type: "image/jpeg",
    url: foto(30, '<circle cx="270" cy="200" r="34" fill="hsl(10 50% 40%)"/>'),
    by: "Rosa Lima",
    at: "2026-11-04T09:21:00-04:00",
  },
  {
    id: "r3",
    name: "Descarga del camión.mp4",
    size: 18_874_368,
    type: "video/mp4",
    url: sample("Descarga del camión.mp4"),
    thumbnail: foto(205, ""),
    by: "Rosa Lima",
    at: "2026-11-04T09:12:00-04:00",
  },
  {
    id: "r4",
    name: "Llamada con el transportista.m4a",
    size: 902_144,
    url: sample("Llamada con el transportista.m4a"),
    by: "Carla Rojas",
    at: "2026-11-04T10:02:00-04:00",
  },
  /* What a phone sends and this browser cannot draw: the icon says it is a photo. */
  {
    id: "r5",
    name: "IMG_4083.heic",
    size: 1_884_160,
    type: "image/heic",
    url: "data:image/heic;base64,AAAA",
    by: "Rosa Lima",
    at: "2026-11-04T09:22:00-04:00",
  },
];

/**
 * **Las fotos de una recepción** (`layout="grid"`): se reconocen mirándolas, no leyendo
 * «IMG_4081.jpg». Los gestos son los de la lista: abrir, bajar, quitar y deshacer. Un video lleva
 * su marca; una foto que el navegador no puede dibujar (HEIC) muestra su ícono, no una imagen rota.
 */
export const EnCuadricula: Story = {
  args: { files: RECEPCION },
  render: function Render() {
    const [files, setFiles] = useState<readonly AttachmentFile[]>(RECEPCION);
    const [abierto, setAbierto] = useState("");
    return (
      <ToastProvider>
        <div className="mx-auto max-w-4xl p-6">
          <Attachments
            layout="grid"
            camera
            files={files}
            now={NOW}
            accept="image/*,video/*"
            onOpen={(file) => setAbierto(file.name)}
            onAdd={() => {}}
            onRemove={(file) => setFiles((now) => now.filter((one) => one.id !== file.id))}
            onRestore={(file, index) =>
              setFiles((now) => [...now.slice(0, index), file, ...now.slice(index)])
            }
          />
          <p role="status" className="mt-3 text-meta text-muted">
            {abierto === "" ? "" : `Abierto: ${abierto}`}
          </p>
        </div>
      </ToastProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const lista = canvas.getByRole("list", { name: "Adjuntos" });
    const fichas = within(lista).getAllByRole("listitem");
    /* Side by side: a grid, not a list of lines. */
    await expect(fichas[1]!.getBoundingClientRect().top).toBe(
      fichas[0]!.getBoundingClientRect().top,
    );
    await waitFor(() => expect(fichas[4]!.querySelector("img")).toBeNull());
    await expect(within(fichas[4]!).getByText("heic")).toBeVisible();
    await userEvent.click(fichas[2]!.querySelector("img")!);
    await expect(canvas.getByText("Abierto: Descarga del camión.mp4")).toBeVisible();
    await userEvent.click(
      within(fichas[0]!).getByRole("button", { name: "Quitar el archivo" }),
    );
    await waitFor(() => expect(within(lista).getAllByRole("listitem")).toHaveLength(4));
    /* The next one's trash has the focus: several go in a row from the keyboard. */
    await waitFor(() =>
      expect(
        within(lista).getAllByRole("button", { name: "Quitar el archivo" })[0],
      ).toHaveFocus(),
    );
    await userEvent.click(
      await within(document.body).findByRole("button", { name: "Deshacer" }),
    );
    await waitFor(() =>
      expect(within(lista).getAllByRole("listitem")[0]).toHaveTextContent("IMG_4081.jpg"),
    );
  },
};
