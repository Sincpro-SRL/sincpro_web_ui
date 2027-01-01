import {
  addToThread,
  type BlockActionEvent,
  BlockButtons,
  type BlockRendererProps,
  ChatComposer,
  ChatLayout,
  type ChatMessage,
  ChatProvider,
  ChatThread,
  type ComposerActionSpec,
  type Conversation,
  ConversationList,
  Dialog,
  type MessageActionSpec,
  type MessageBlock,
  MessageProvider,
  MessageView,
  readDraft,
  type TemplateBlock,
  TemplateForm,
  ThreadPanel,
  ToastProvider,
  toggleReaction,
  useComposer,
  useMessage,
  VideoClip,
  VoiceNote,
  VoiceRecorder,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CalendarPlus,
  FileText,
  LayoutTemplate,
  ListTodo,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { VOICE_PEAKS, voiceSample } from "../../support/audio";
import { answerClipboard } from "../../support/clipboard";

/**
 * Context: **la API del chat.** Un mensaje ya no es sólo texto: se edita en su lugar, se borra
 * con «Deshacer», se fija, se reintenta si no salió, abre un hilo y lleva bloques —un
 * registro, una aprobación, una reunión, una nota de voz— que la aplicación declara como DATOS
 * y el sistema dibuja. `ChatProvider` dice las respuestas una vez; cada botón aparece sólo si
 * su respuesta existe. Las acciones del mensaje flotan sobre su esquina (al pasar, al
 * enfocar, y siempre en una pantalla táctil).
 */
const meta = {
  title: "3 · Componentes/Actividad/Chat · mensajes, bloques y API",
  component: MessageView,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "MessageView en partes, ChatProvider (respuestas, bloques propios, acciones), bloques tipados (registro, aprobación, reunión, nota de voz, video, enlace), el compositor en partes con «/», adjuntos y nota de voz, y el hilo que dibuja sólo lo que está a la vista.",
      },
    },
  },
  decorators: [
    (Story) => (
      <ToastProvider>
        <div className="h-[40rem]">
          <Story />
        </div>
      </ToastProvider>
    ),
  ],
} satisfies Meta<typeof MessageView>;

export default meta;
type Story = StoryObj<typeof meta>;

const AHORA = new Date(2026, 11, 7, 11, 30);
const hoy = (h: number, m: number) => new Date(2026, 11, 7, h, m);

/* ── Gestionar ─────────────────────────────────────────────────────────────── */

const GESTION: ChatMessage[] = [
  {
    id: "g1",
    author: "Ana Ruiz",
    body: "¿Ya está la cotización de la clínica?",
    at: hoy(9, 10),
    pinned: true,
    thread: { count: 3, lastAt: hoy(10, 2), participants: ["Ana Ruiz", "Luis David"] },
  },
  {
    id: "g2",
    author: "Andrés",
    mine: true,
    body: "Sí, la mando antes del mediodía.",
    at: hoy(9, 14),
    status: "read",
  },
  {
    id: "g3",
    author: "Andrés",
    mine: true,
    body: "Te paso también el cronograma.",
    at: hoy(9, 15),
    status: "failed",
  },
  {
    id: "g4",
    author: "Luis David",
    body: "Recordá que el precio cambió en noviembre.",
    at: hoy(10, 40),
    reactions: [{ emoji: "👍", count: 1 }],
  },
];

const ACCIONES: MessageActionSpec[] = [
  {
    id: "task",
    label: "Convertir en tarea",
    icon: ListTodo,
    when: (message) => message.mine !== true,
    run: () => undefined,
  },
];

function Gestion() {
  const [mensajes, setMensajes] = useState(GESTION);
  const cambiar = (id: string, change: (m: ChatMessage) => ChatMessage) =>
    setMensajes((prev) => prev.map((m) => (m.id === id ? change(m) : m)));
  return (
    <ChatProvider
      now={AHORA}
      messageActions={ACCIONES}
      onReact={(m, emoji) =>
        cambiar(m.id, (x) => ({ ...x, reactions: toggleReaction(x.reactions, emoji) }))
      }
      onReply={() => undefined}
      onEdit={(m, body) => cambiar(m.id, (x) => ({ ...x, body, editedAt: new Date() }))}
      onDelete={(m) => {
        cambiar(m.id, (x) => ({ ...x, deleted: true }));
        return () => cambiar(m.id, (x) => ({ ...x, deleted: false }));
      }}
      onRetry={(m) => cambiar(m.id, (x) => ({ ...x, status: "sent" }))}
      onPin={(m, pinned) => cambiar(m.id, (x) => ({ ...x, pinned }))}
      onOpenThread={() => undefined}
    >
      <div className="flex h-full flex-col bg-ground">
        <ChatThread messages={mensajes} label="Clínica San Gabriel" />
      </div>
    </ChatProvider>
  );
}

/**
 * **Gestionar los mensajes.** Lo propio se edita en su lugar (Enter guarda, Esc cancela) y
 * queda «(editado)»; se elimina sin preguntar y el aviso ofrece «Deshacer». Lo que no salió
 * dice «No se envió» con «Reintentar»; lo leído, «Visto». El ⋯ lleva copiar, fijar y las
 * acciones de la aplicación («Convertir en tarea», sólo en lo ajeno).
 */
export const Gestionar: Story = {
  render: () => <Gestion />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await expect(await canvas.findByText("Te paso también el cronograma.")).toBeVisible();

    /* Edit in place. */
    const [editar] = await canvas.findAllByRole(
      "button",
      { name: "Editar" },
      { timeout: 10000 },
    );
    await userEvent.click(editar!);
    const caja = await canvas.findByRole(
      "textbox",
      { name: "Editar el mensaje" },
      { timeout: 10000 },
    );
    await userEvent.clear(caja);
    await userEvent.type(caja, "Sí, la mando antes de las 12.{Enter}");
    await expect(await canvas.findByText("Sí, la mando antes de las 12.")).toBeVisible();
    await expect(canvas.getByText("(editado)")).toBeVisible();

    /* Retry what failed. */
    await userEvent.click(canvas.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(canvas.queryByText("No se envió")).toBeNull());

    /* Delete, then undo. */
    const barras = await canvas.findAllByRole("toolbar", {
      name: "Acciones del mensaje de Andrés",
    });
    await userEvent.click(within(barras[0]!).getByRole("button", { name: "Más acciones" }));
    await userEvent.click(await page.findByRole("menuitem", { name: "Eliminar" }));
    await expect(await canvas.findByText("Se eliminó este mensaje")).toBeVisible();
    await userEvent.click(await page.findByRole("button", { name: "Deshacer" }));
    await expect(await canvas.findByText("Sí, la mando antes de las 12.")).toBeVisible();

    /* The application's action appears only on somebody else's message. */
    const ajena = canvas.getByRole("toolbar", { name: "Acciones del mensaje de Luis David" });
    await userEvent.click(within(ajena).getByRole("button", { name: "Más acciones" }));
    await expect(
      await page.findByRole("menuitem", { name: "Convertir en tarea" }),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
  },
};

/* ── Bloques ───────────────────────────────────────────────────────────────── */

const VOZ = voiceSample(4);

const BLOQUES: ChatMessage[] = [
  {
    id: "b1",
    author: "Asistente",
    body: "La factura que pediste:",
    at: hoy(10, 0),
    blocks: [
      {
        kind: "record",
        title: "FAC-0418 · Clínica San Gabriel",
        subtitle: "Vence el 15 de diciembre",
        status: { label: "Por cobrar", tone: "warn" },
        fields: [
          { label: "Total", value: "Bs 12.480,00" },
          { label: "Saldo", value: "Bs 4.160,00" },
        ],
        open: true,
        actions: [{ id: "remind", label: "Enviar recordatorio" }],
      },
    ],
  },
  {
    id: "b2",
    author: "Luis David",
    body: "",
    at: hoy(10, 5),
    blocks: [
      {
        kind: "approval",
        id: "desc",
        title: "Descuento del 12 % para Constructora Illimani",
        detail: "Supera el 10 % que aprueba ventas sin gerencia.",
        state: "pending",
      },
    ],
  },
  {
    id: "b3",
    author: "Ana Ruiz",
    body: "Les dejo la reunión de seguimiento.",
    at: hoy(10, 20),
    blocks: [
      {
        kind: "event",
        id: "reu",
        title: "Seguimiento de implementación",
        start: hoy(15, 0),
        end: hoy(15, 45),
        place: "Meet",
        link: "https://meet.example.com/abc",
        attendees: ["Ana Ruiz", "Andrés", "Luis David"],
      },
    ],
  },
  {
    id: "b4",
    author: "Ana Ruiz",
    body: "",
    at: hoy(10, 22),
    blocks: [
      {
        kind: "audio",
        src: VOZ,
        duration: 4,
        peaks: VOICE_PEAKS,
        transcript: "Les confirmo que el jueves pasamos a revisar el almacén con el equipo.",
        transcriptBy: "assistant",
      },
    ],
  },
  {
    id: "b5",
    author: "Luis David",
    body: "La grabación de la demo y el manual:",
    at: hoy(10, 30),
    blocks: [
      { kind: "video", url: "https://videos.example.com/demo-erp", title: "Demo del ERP" },
      {
        kind: "link",
        url: "https://docs.example.com/manual",
        title: "Manual de cierre de mes",
        description: "Paso a paso del cierre contable en el ERP.",
        site: "docs.example.com",
      },
    ],
  },
];

function Bloques() {
  const [mensajes, setMensajes] = useState(BLOQUES);
  const [ultima, setUltima] = useState("");
  const decidir = ({ message, block, action }: BlockActionEvent) => {
    setUltima(`${action.label} · ${message.author}`);
    if (block.kind === "approval") {
      const state = action.id === "approve" ? "approved" : "rejected";
      setMensajes((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? {
                ...m,
                blocks: m.blocks?.map((b) =>
                  b === block ? { ...b, state, decidedBy: "Andrés", decidedAt: AHORA } : b,
                ) as MessageBlock[],
              }
            : m,
        ),
      );
    }
    if (block.kind === "event" && (action.id === "rsvp-yes" || action.id === "rsvp-no")) {
      const response = action.id === "rsvp-yes" ? "yes" : "no";
      setMensajes((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? {
                ...m,
                blocks: m.blocks?.map((b) =>
                  b === block ? { ...b, response } : b,
                ) as MessageBlock[],
              }
            : m,
        ),
      );
    }
  };
  return (
    <ChatProvider now={AHORA} onAction={decidir}>
      <div className="flex h-full flex-col bg-ground">
        <ChatThread messages={mensajes} label="Bloques" />
        <p role="status" className="border-t border-line px-5 py-2 text-micro text-muted">
          {ultima === "" ? "Ninguna acción todavía" : `Acción: ${ultima}`}
        </p>
      </div>
    </ChatProvider>
  );
}

/**
 * **Bloques.** Lo que un mensaje lleva además de palabras, como datos: el registro con su
 * estado y «Abrir», la aprobación (Aprobar / Rechazar, y después quién y cuándo), la reunión
 * con «Unirse» y Voy / No voy, la nota de voz con su onda y su transcripción marcada como del
 * asistente, el video y el enlace. Ningún botón abre nada solo: emite `onAction` y la
 * aplicación decide (en web-composer, una vista del compositor).
 */
export const ConBloques: Story = {
  name: "Con bloques",
  render: () => <Bloques />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("FAC-0418 · Clínica San Gabriel", undefined, {
        timeout: 10000,
      }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Aprobar" }));
    await expect(await canvas.findByText("Aprobado por Andrés")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Voy" }));
    await expect(canvas.getByRole("button", { name: "Voy" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("status")).toHaveTextContent("Acción: Voy · Ana Ruiz");
    await userEvent.click(
      await canvas.findByRole("button", { name: "Ver la transcripción" }, { timeout: 10000 }),
    );
    await expect(await canvas.findByText("Transcripción automática")).toBeVisible();
  },
};

/* ── Un bloque propio y una fila propia ────────────────────────────────────── */

type Cotizacion = { numero: string; total: string; vence: string };

/** A block of the application's own: drawn by its registry, with the system's buttons. */
function TarjetaCotizacion({ block, message, act }: BlockRendererProps) {
  const data = (block.kind === "custom" ? block.data : undefined) as Cotizacion | undefined;
  if (data === undefined) return null;
  return (
    <div className="flex flex-col gap-2 rounded-box border border-line bg-surface p-3">
      <span className="flex items-center gap-2 text-meta font-semibold text-ink">
        <FileText className="size-4 text-muted" aria-hidden />
        Cotización {data.numero}
      </span>
      <span className="text-meta text-muted">
        {data.total} · vence {data.vence} · para {message.author}
      </span>
      <BlockButtons
        actions={[
          { id: "accept", label: "Aceptar", icon: ShieldCheck },
          { id: "ask", label: "Pedir cambios", emphasis: "quiet" },
        ]}
        act={act}
      />
    </div>
  );
}

/** A row the application's way: the parts it wants, in its order, and its own between them. */
function FilaCompacta() {
  const { message } = useMessage();
  return (
    <MessageView.Root>
      <MessageView.Avatar />
      <MessageView.Content>
        <MessageView.Header />
        {message.author === "Asistente" ? (
          <span className="inline-flex items-center gap-1 text-micro text-muted">
            <Sparkles className="size-3" aria-hidden /> Respuesta del asistente
          </span>
        ) : null}
        <MessageView.Bubble />
        <MessageView.Blocks />
        <MessageView.Reactions />
        <MessageView.Actions />
      </MessageView.Content>
    </MessageView.Root>
  );
}

const PROPIOS: ChatMessage[] = [
  {
    id: "p1",
    author: "Asistente",
    body: "Preparé la cotización con los precios de noviembre.",
    at: hoy(11, 0),
    blocks: [
      {
        kind: "custom",
        type: "cotizacion",
        data: { numero: "COT-2291", total: "Bs 8.900,00", vence: "el 20 de diciembre" },
        fallback: "Cotización COT-2291",
      },
    ],
  },
  {
    id: "p2",
    author: "Ana Ruiz",
    body: "Y este bloque no lo conoce nadie: dice su texto de respaldo.",
    at: hoy(11, 5),
    blocks: [{ kind: "custom", type: "desconocido", fallback: "Un adjunto de otra versión" }],
  },
];

/**
 * **Lo propio.** `blocks={{ cotizacion }}` dibuja un bloque que el sistema no conoce, con los
 * botones del sistema (`BlockButtons`); uno que nadie registró dice su `fallback`.
 * `components={{ Message }}` cambia la fila entera: aquí, la marca del asistente entre la
 * cabecera y la burbuja.
 */
function Propios() {
  const [ultima, setUltima] = useState("");
  return (
    <ChatProvider
      now={AHORA}
      blocks={{ cotizacion: TarjetaCotizacion }}
      components={{ Message: FilaCompacta }}
      onAction={({ action }) => setUltima(action.label)}
      onReact={() => undefined}
    >
      <div className="flex h-full flex-col bg-ground">
        <ChatThread messages={PROPIOS} label="Propios" />
        <p role="status" className="border-t border-line px-5 py-2 text-micro text-muted">
          {ultima === "" ? "Ninguna acción todavía" : `Acción: ${ultima}`}
        </p>
      </div>
    </ChatProvider>
  );
}

export const BloqueYFilaPropios: Story = {
  name: "Bloque y fila propios",
  render: () => <Propios />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("Cotización COT-2291", undefined, { timeout: 10000 }),
    ).toBeVisible();
    await expect(canvas.getByText("Respuesta del asistente")).toBeVisible();
    await expect(canvas.getByText("Un adjunto de otra versión")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Aceptar" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Acción: Aceptar");
  },
};

/**
 * **Un mensaje suelto.** Fuera de un hilo, `MessageProvider` le da el mensaje a las partes: una
 * vista previa, una notificación, el mensaje que se cita en otra pantalla.
 */
export const MensajeSuelto: Story = {
  name: "Un mensaje suelto",
  render: () => (
    <div className="max-w-(--container-short) p-6">
      <MessageProvider
        value={{
          message: { ...GESTION[0]!, thread: undefined, pinned: false },
          first: true,
          variant: "bubble",
        }}
      >
        <MessageView />
      </MessageProvider>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("¿Ya está la cotización de la clínica?")).toBeVisible();
    /* Without a provider nothing is offered but what needs no answer: copying the words. */
    await expect(canvas.queryByRole("button", { name: "Editar" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: "Responder" })).toBeNull();
  },
};

/* ── Voz y video ───────────────────────────────────────────────────────────── */

/**
 * **La nota de voz y el video.** La onda es un deslizador: las flechas avanzan cinco segundos,
 * Inicio y Fin van a los bordes, y se lee «0:05 de 0:04». La velocidad cambia de 1× a 1,5× y
 * 2×; la transcripción se abre debajo. El grabador pide el micrófono sólo al tocarlo; si se lo
 * niegan, lo dice.
 */
export const VozYVideo: Story = {
  name: "Voz y video",
  render: () => (
    <div className="flex max-w-(--container-short) flex-col gap-4 p-6">
      <VoiceNote
        src={VOZ}
        duration={4}
        peaks={VOICE_PEAKS}
        transcript="Les confirmo que el jueves pasamos a revisar el almacén."
      />
      <VideoClip url="https://videos.example.com/demo-erp" title="Demo del ERP" />
      <VoiceRecorder onRecorded={() => undefined} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const onda = canvas.getByRole("slider");
    onda.focus();
    await userEvent.keyboard("{End}");
    await expect(onda).toHaveAttribute("aria-valuetext", "0:04 de 0:04");
    await userEvent.keyboard("{Home}");
    await expect(onda).toHaveAttribute("aria-valuetext", "0:00 de 0:04");
    await userEvent.click(canvas.getByRole("button", { name: "Velocidad 1×" }));
    await expect(canvas.getByRole("button", { name: "Velocidad 1,5×" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Ver la transcripción" }));
    await expect(canvas.getByText(/pasamos a revisar el almacén/)).toBeVisible();
  },
};

/* ── El compositor ─────────────────────────────────────────────────────────── */

const AGREGAR: ComposerActionSpec[] = [
  {
    id: "meet",
    label: "Programar reunión",
    hint: "Agrega una invitación al mensaje",
    icon: CalendarPlus,
    run: () => ({
      kind: "event",
      title: "Revisión de la propuesta",
      start: hoy(16, 0),
      end: hoy(16, 30),
      place: "Sala 2",
    }),
  },
  {
    id: "approval",
    label: "Pedir aprobación",
    icon: ShieldCheck,
    run: () => ({ kind: "approval", title: "Aprobar la propuesta", state: "pending" }),
  },
];

/** A button of the application's own inside the box: it reads the draft and sends. */
function BotonUrgente() {
  const { state, actions } = useComposer();
  return (
    <button
      type="button"
      disabled={!state.ready}
      onClick={() => {
        actions.setText(`🔴 ${state.text}`);
        void actions.submit();
      }}
      className="rounded-control px-2 py-1 text-micro font-medium text-bad hover:bg-bad/8 disabled:opacity-50"
    >
      Enviar como urgente
    </button>
  );
}

function Compositor() {
  const [mensajes, setMensajes] = useState<ChatMessage[]>([]);
  return (
    <ChatProvider now={AHORA} composerActions={AGREGAR}>
      <div className="flex h-full flex-col bg-ground">
        <ChatThread messages={mensajes} label="Borrador" />
        <ChatComposer
          attach={{ max: 3 }}
          voice
          onSend={(text, draft) =>
            setMensajes((prev) => [
              ...prev,
              {
                id: `c${prev.length}`,
                author: "Andrés",
                mine: true,
                body: text,
                at: AHORA,
                blocks: [...draft.blocks],
              },
            ])
          }
        >
          <ChatComposer.Draft />
          <ChatComposer.Input />
          <ChatComposer.Toolbar>
            <ChatComposer.Attach />
            <ChatComposer.Record />
            <ChatComposer.Emoji />
            <ChatComposer.Actions />
            <ChatComposer.Spacer />
            <BotonUrgente />
            <ChatComposer.Send />
          </ChatComposer.Toolbar>
        </ChatComposer>
      </div>
    </ChatProvider>
  );
}

/**
 * **El compositor, en partes.** «+» y «/» ofrecen lo que la aplicación declaró
 * (`composerActions`): lo elegido entra al borrador como un bloque, se ve antes de enviarlo y
 * se quita con ×. Archivos con el clip, soltándolos o pegándolos —unas celdas de Excel, que
 * vienen con una foto de ellas, se escriben—; la nota de voz con el micrófono. Las partes van
 * en el orden que se escriben, y `useComposer()` le da a un botón propio el borrador y
 * `submit`.
 */
export const CompositorEnPartes: Story = {
  name: "Compositor en partes",
  render: () => <Compositor />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const caja = canvas.getByRole("textbox", { name: "Mensaje" });
    await userEvent.type(caja, "/reu");
    const lista = await canvas.findByRole("listbox", { name: "Comandos" });
    await expect(
      within(lista).getByRole("option", { name: /Programar reunión/ }),
    ).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByRole("button", { name: /Quitar/ })).toBeVisible();
    await userEvent.type(caja, "Te propongo esta hora");
    await userEvent.click(canvas.getByRole("button", { name: "Enviar" }));
    await expect(await canvas.findByText("Revisión de la propuesta")).toBeVisible();
    await expect(canvas.getByText("Te propongo esta hora")).toBeVisible();
    await expect(caja).toHaveValue("");

    /* Lo que nadie atiende lo escribe el navegador: `true`. */
    const pegar = (html: string) => {
      const clipboardData = new DataTransfer();
      if (html !== "") clipboardData.setData("text/html", html);
      clipboardData.items.add(new File(["png"], "image.png", { type: "image/png" }));
      const pegado = { clipboardData, bubbles: true, cancelable: true };
      return caja.dispatchEvent(new ClipboardEvent("paste", pegado));
    };
    await expect(pegar("<table><tr><td>NIA</td><td>150,00</td></tr></table>")).toBe(true);
    await expect(canvas.queryByRole("button", { name: /Quitar/ })).toBeNull();
    await expect(pegar("")).toBe(false);
    await expect(await canvas.findByRole("button", { name: /Quitar/ })).toBeVisible();
  },
};

/* ── Mucho historial ───────────────────────────────────────────────────────── */

const PERSONAS = ["Ana Ruiz", "Luis David", "Andrés", "María Quispe"];

function historial(n: number, desde = 0): ChatMessage[] {
  return Array.from({ length: n }, (_, k) => {
    const i = desde + k;
    const author = PERSONAS[i % PERSONAS.length]!;
    return {
      id: `h${i}`,
      author,
      mine: author === "Andrés",
      body:
        i % 7 === 0
          ? `Mensaje ${i + 1}: uno más largo, que ocupa dos renglones en la columna y obliga a medir la fila de verdad.`
          : `Mensaje ${i + 1}`,
      at: new Date(AHORA.getTime() - (20_000 - i) * 4 * 60_000),
    };
  });
}

/**
 * **Cinco mil mensajes, liviano.** Desde 150 filas el hilo dibuja sólo lo que está a la vista
 * (y unas pocas de margen); cada fila se mide al dibujarse, así un mensaje largo no rompe el
 * scroll. Al llegar arriba pide la página anterior, y lo que se estaba leyendo no se mueve.
 */
function Historial() {
  const [mensajes, setMensajes] = useState(() => historial(5000, 1000));
  const [cargando, setCargando] = useState(false);
  return (
    <div className="flex h-full flex-col bg-ground">
      <ChatThread
        messages={mensajes}
        now={AHORA}
        loadingOlder={cargando}
        onLoadOlder={
          mensajes.length >= 6000
            ? undefined
            : () => {
                setCargando(true);
                setTimeout(() => {
                  setMensajes((prev) => [...historial(1000, 0), ...prev]);
                  setCargando(false);
                }, 300);
              }
        }
      />
    </div>
  );
}

export const MuchoHistorial: Story = {
  name: "Mucho historial",
  render: () => <Historial />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/^Mensaje 6000/)).toBeVisible();
    const dibujadas = canvasElement.querySelectorAll('[data-ui="chat.message"]').length;
    await expect(dibujadas).toBeLessThan(120);
    await expect(dibujadas).toBeGreaterThan(0);
  },
};

/* ── Hilos ─────────────────────────────────────────────────────────────────── */

const CANALES: Conversation[] = [
  {
    id: "imp",
    title: "# implementación-clinica",
    preview: "¿Quién cubre el jueves?",
    at: hoy(10, 2),
    unread: 3,
  },
  { id: "ven", title: "# ventas", preview: "Cerramos la cotización", at: hoy(9, 40) },
];

const CANAL: ChatMessage[] = [
  {
    id: "q1",
    author: "Ana Ruiz",
    body: "¿Quién cubre la visita del jueves a la clínica?",
    at: hoy(9, 0),
    thread: { count: 2, lastAt: hoy(9, 30), participants: ["Luis David", "María Quispe"] },
  },
  {
    id: "q2",
    author: "Luis David",
    body: "Subí el cronograma a la carpeta.",
    at: hoy(9, 45),
  },
];

const DEL_HILO: ChatMessage[] = [
  { id: "r1", author: "Luis David", body: "Yo puedo a la mañana.", at: hoy(9, 20) },
  { id: "r2", author: "María Quispe", body: "Yo a la tarde, si hace falta.", at: hoy(9, 30) },
];

function Hilos() {
  const [canal, setCanal] = useState(CANAL);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [respuestas, setRespuestas] = useState(DEL_HILO);
  const [resuelto, setResuelto] = useState(false);
  const raiz = canal.find((m) => m.id === abierto);
  return (
    <ChatProvider
      now={AHORA}
      onOpenThread={(m) => setAbierto(m.id)}
      onReact={() => undefined}
    >
      <ChatLayout>
        <ChatLayout.List label="Canales">
          <ConversationList
            conversations={CANALES}
            selectedId="imp"
            onSelect={() => undefined}
            now={AHORA}
          />
        </ChatLayout.List>
        <ChatLayout.Main>
          <ChatThread messages={canal} label="# implementación-clinica" />
          <ChatComposer
            onSend={(text) =>
              setCanal((prev) => [
                ...prev,
                {
                  id: `q${prev.length + 1}`,
                  author: "Andrés",
                  mine: true,
                  body: text,
                  at: AHORA,
                },
              ])
            }
          />
        </ChatLayout.Main>
        {raiz === undefined ? null : (
          <ChatLayout.Side>
            <ThreadPanel
              root={raiz}
              replies={respuestas}
              resolved={resuelto}
              onResolve={setResuelto}
              onClose={() => setAbierto(null)}
              onSend={(text, _draft, { alsoSend }) => {
                const nueva: ChatMessage = {
                  id: `r${respuestas.length + 1}`,
                  author: "Andrés",
                  mine: true,
                  body: text,
                  at: AHORA,
                };
                setRespuestas((prev) => [...prev, nueva]);
                setCanal((prev) => [
                  ...prev.map((m) =>
                    m.id === raiz.id ? { ...m, thread: addToThread(m.thread, nueva) } : m,
                  ),
                  ...(alsoSend ? [{ ...nueva, id: `e${nueva.id}` }] : []),
                ]);
              }}
            />
          </ChatLayout.Side>
        )}
      </ChatLayout>
    </ChatProvider>
  );
}

/**
 * **Hilos al costado.** Una pregunta que se lleva doce respuestas ocupa una línea en el canal
 * («2 respuestas · última hace 2 h») y las respuestas viven al lado, con su caja. «También
 * enviar a la conversación» la publica en los dos lados; «Resolver» la da por contestada sin
 * borrar nada. `ChatLayout` pone la lista, la conversación y el hilo en columnas; angosto,
 * muestra una sola: el hilo cuando está abierto.
 */
export const HilosAlCostado: Story = {
  name: "Hilos al costado",
  render: () => <Hilos />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: /2 respuestas/ }, { timeout: 10000 }),
    );
    const hilo = await canvas.findByRole("region", { name: "Hilo" });
    await expect(within(hilo).getByText("Yo a la tarde, si hace falta.")).toBeVisible();
    await userEvent.click(
      within(hilo).getByRole("checkbox", { name: "También enviar a la conversación" }),
    );
    await userEvent.type(
      within(hilo).getByRole("textbox", { name: "Responder en hilo" }),
      "Entonces voy yo con Luis.{Enter}",
    );
    await expect(await within(hilo).findByText("Entonces voy yo con Luis.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: /3 respuestas/ })).toBeInTheDocument();
    await userEvent.click(within(hilo).getByRole("button", { name: "Resolver" }));
    await expect(within(hilo).getByText("Resuelto")).toBeVisible();
    await userEvent.click(within(hilo).getByRole("button", { name: "Cerrar el hilo" }));
    await expect(canvas.queryByRole("region", { name: "Hilo" })).toBeNull();
  },
};

/* ── Plantillas tipo WhatsApp ──────────────────────────────────────────────── */

const RECORDATORIO: TemplateBlock = {
  kind: "template",
  name: "recordatorio_visita",
  header: "Recordatorio de visita",
  body: "Hola {{1}}, te esperamos el {{2}} para la revisión del almacén. ¿Nos confirmás?",
  footer: "Sincpro · Respondé SALIR para no recibir avisos",
  buttons: [
    { kind: "reply", id: "confirm", label: "Confirmar" },
    { kind: "reply", id: "reschedule", label: "Reprogramar" },
    { kind: "call", label: "Llamar", phone: "+59170000000" },
  ],
};

const PLANTILLAS: ChatMessage[] = [
  {
    id: "w1",
    author: "Sincpro",
    mine: true,
    body: "",
    at: hoy(9, 0),
    blocks: [
      {
        kind: "template",
        name: "factura_emitida",
        header: { kind: "document", src: "data:text/plain,FAC-0418", name: "FAC-0418.pdf" },
        body: "Tu factura {{1}} por {{2}} vence el {{3}}.",
        values: { "1": "FAC-0418", "2": "Bs 12.480,00", "3": "15 de diciembre" },
        footer: "Pagá con QR o transferencia",
        buttons: [
          { kind: "url", label: "Pagar ahora", href: "https://pagos.example.com/FAC-0418" },
          { kind: "copy", label: "Copiar código de pago", value: "PAGO-0418-77" },
        ],
      },
    ],
  },
  {
    id: "w2",
    author: "Sincpro",
    mine: true,
    body: "",
    at: hoy(9, 5),
    blocks: [{ ...RECORDATORIO, values: { "1": "Ana", "2": "jueves 11 a las 10:00" } }],
  },
  {
    id: "w3",
    author: "Sincpro",
    mine: true,
    body: "",
    at: hoy(9, 10),
    blocks: [
      {
        kind: "template",
        body: "¿En qué te ayudamos hoy?",
        list: {
          sections: [
            {
              title: "Facturación",
              rows: [
                { id: "copy", title: "Segunda copia", description: "De una factura emitida" },
                { id: "nit", title: "Cambiar el NIT" },
              ],
            },
            { title: "Soporte", rows: [{ id: "agent", title: "Hablar con una persona" }] },
          ],
        },
      },
    ],
  },
];

function Plantillas() {
  const [mensajes, setMensajes] = useState(PLANTILLAS);
  const [eligiendo, setEligiendo] = useState(false);
  const resolver = useRef<((block: TemplateBlock | undefined) => void) | null>(null);
  const responder = ({ message, block, action }: BlockActionEvent) =>
    setMensajes((prev) =>
      prev.map((m) =>
        m.id === message.id
          ? {
              ...m,
              blocks: m.blocks?.map((b) =>
                b === block ? { ...b, answer: action.id } : b,
              ) as MessageBlock[],
            }
          : m,
      ),
    );
  const acciones: ComposerActionSpec[] = [
    {
      id: "template",
      label: "Usar una plantilla",
      hint: "Recordatorio de visita, con Confirmar y Reprogramar",
      icon: LayoutTemplate,
      /* The action opens the application's modal and resolves with the block: it lands in
         the draft, seen before it is sent. */
      run: () =>
        new Promise<TemplateBlock | undefined>((resolve) => {
          resolver.current = resolve;
          setEligiendo(true);
        }),
    },
  ];
  const cerrar = (block: TemplateBlock | undefined) => {
    resolver.current?.(block);
    resolver.current = null;
    setEligiendo(false);
  };
  return (
    <ChatProvider now={AHORA} onAction={responder} composerActions={acciones}>
      <div className="flex h-full flex-col bg-ground">
        <ChatThread messages={mensajes} label="WhatsApp · Clínica San Gabriel" />
        <ChatComposer
          draftKey="historia-plantillas"
          onSend={(text, draft) =>
            setMensajes((prev) => [
              ...prev,
              {
                id: `p${prev.length}`,
                author: "Sincpro",
                mine: true,
                body: text,
                at: AHORA,
                blocks: [...draft.blocks],
              },
            ])
          }
        />
      </div>
      {eligiendo ? (
        <Dialog
          open
          width="lg"
          title="Recordatorio de visita"
          onClose={() => cerrar(undefined)}
        >
          <TemplateForm
            template={RECORDATORIO}
            labels={{ "1": "Nombre del cliente", "2": "Día y hora" }}
            onSubmit={cerrar}
            onCancel={() => cerrar(undefined)}
          />
        </Dialog>
      ) : null}
    </ChatProvider>
  );
}

/**
 * **Plantillas tipo WhatsApp.** La factura con su PDF arriba, «Pagar ahora» y el código para
 * copiar; el recordatorio con «Confirmar / Reprogramar / Llamar» —al responder queda la ✓ y el
 * resto se apaga—; y una lista de opciones por secciones. Desde «+» (o `/plan`), «Usar una
 * plantilla» abre el modal de la aplicación: los datos a la izquierda, el mensaje como llegará
 * a la derecha, y lo que falta se ve como `{{2}}`. Lo escrito sin enviar queda como borrador
 * (`draftKey`) y vuelve al regresar.
 */
export const PlantillasTipoWhatsApp: Story = {
  name: "Plantillas tipo WhatsApp",
  render: () => <Plantillas />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      await canvas.findByRole("link", { name: "Pagar ahora" }, { timeout: 10000 }),
    ).toHaveAttribute("href", "https://pagos.example.com/FAC-0418");
    await userEvent.click(canvas.getByRole("button", { name: "Confirmar" }));
    await expect(canvas.getByRole("button", { name: "Confirmar" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(canvas.getByRole("button", { name: "Reprogramar" })).toBeDisabled();

    await userEvent.click(canvas.getByRole("button", { name: "Agregar al mensaje" }));
    await userEvent.click(await page.findByRole("menuitem", { name: /Usar una plantilla/ }));
    const modal = await page.findByRole("dialog");
    await expect(within(modal).getByRole("status")).toHaveTextContent("Faltan 2 datos");
    await userEvent.type(
      within(modal).getByRole("textbox", { name: /^Nombre del cliente/ }),
      "Luis",
    );
    await userEvent.type(
      within(modal).getByRole("textbox", { name: /^Día y hora/ }),
      "viernes 12 a las 9:00",
    );
    await userEvent.click(within(modal).getByRole("button", { name: "Agregar al mensaje" }));
    await expect(await canvas.findByRole("button", { name: /Quitar/ })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Enviar" }));
    await expect(
      await canvas.findByText(/Hola Luis, te esperamos el viernes 12 a las 9:00/),
    ).toBeVisible();
    await expect(readDraft("historia-plantillas")).toBe("");
  },
};

/**
 * **Copiar, cuando el navegador no deja.** Sin permiso —o en una página sin cifrar— el texto no
 * llega al portapapeles, y quien pega después pega lo que tenía antes. El botón de un código lo
 * dice en su lugar; el menú de un mensaje, que se cierra al elegir, con un aviso.
 */
export const CopiarPuedeFallar: Story = {
  name: "Copiar, cuando el navegador no deja",
  beforeEach: () => answerClipboard(() => Promise.reject(new Error("denied"))),
  render: () => (
    <ChatProvider now={AHORA}>
      <ChatThread
        messages={[
          { id: "c1", author: "Ana Rojas", body: "¿Con qué código pago?", at: hoy(9, 0) },
          { ...PLANTILLAS[0]!, id: "c2" },
        ]}
        label="WhatsApp · Clínica San Gabriel"
      />
    </ChatProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const code = await canvas.findByRole(
      "button",
      { name: "Copiar código de pago" },
      { timeout: 10000 },
    );
    await userEvent.click(code);
    await waitFor(() => expect(code).toHaveTextContent("No se pudo copiar"));

    const message = await canvas.findByRole("toolbar", { name: /Ana Rojas/ });
    await userEvent.click(within(message).getByRole("button", { name: "Más acciones" }));
    await userEvent.click(await page.findByRole("menuitem", { name: "Copiar el texto" }));
    await expect(await page.findByRole("alertdialog")).toHaveTextContent("No se pudo copiar");
  },
};

/**
 * **Borradores en la lista.** Lo escrito y no enviado se guarda por conversación
 * (`draftKey`) y la lista lo muestra como «Borrador: …» en vez del último mensaje.
 */
export const BorradoresEnLaLista: Story = {
  name: "Borradores en la lista",
  render: () => (
    <div className="max-w-(--container-activity) bg-surface">
      <ConversationList
        now={AHORA}
        selectedId="ana"
        onSelect={() => undefined}
        conversations={[
          {
            id: "ana",
            title: "Ana Ruiz",
            preview: "¿Me confirman el jueves?",
            at: hoy(10, 2),
          },
          {
            id: "luis",
            title: "Luis David",
            preview: "Subí el cronograma",
            draft: "Te mando la propuesta en un rato, falta",
            at: hoy(9, 40),
          },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Borrador:")).toBeVisible();
    await expect(canvas.queryByText("Subí el cronograma")).toBeNull();
  },
};
