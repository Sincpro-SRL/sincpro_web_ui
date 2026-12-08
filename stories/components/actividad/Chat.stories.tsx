import {
  ChatComposer,
  type ChatMessage,
  type ChatReply,
  ChatThread,
  type Conversation,
  ConversationList,
  replyTo,
  ToastProvider,
  toggleReaction,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * Context: **una conversación.** A la izquierda la lista, con lo último que se dijo y lo que
 * no se leyó; a la derecha el hilo. Quien escribe (el lado activo) queda a la derecha; los
 * demás, a la izquierda. `side` fuerza el borde cuando no coincide con `mine`. Una serie del
 * mismo autor, en el mismo lado, comparte cara y nombre. El hilo abre
 * en el último mensaje, sigue el final mientras se lo mira y no arrastra la lectura. Abajo, el
 * compositor: Enter envía, Shift+Enter cambia de renglón, y el emoji se escribe en la caja.
 * Un mensaje puede venir con formato, con una cita y con reacciones.
 */
const meta = {
  title: "3 · Componentes/Actividad/Chat · conversación y compositor",
  component: ChatThread,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Lista de conversaciones (teclado con flechas, no leídos en palabras). El lado activo —quien está chateando— se alinea a la derecha; el resto, a la izquierda. Días, formato, citas y reacciones. El último mensaje a la vista y botón «Ir al último». Enter envía; el emoji se escribe en la caja. El hilo no arrastra la lectura si la persona está más arriba.",
      },
    },
  },
  decorators: [
    (Story) => (
      <ToastProvider>
        <div className="h-[36rem]">
          <Story />
        </div>
      </ToastProvider>
    ),
  ],
} satisfies Meta<typeof ChatThread>;

export default meta;
type Story = StoryObj<typeof meta>;

const AHORA = new Date(2026, 10, 4, 15, 40);
const ayer = (h: number, m: number) => new Date(2026, 10, 3, h, m);
const hoy = (h: number, m: number) => new Date(2026, 10, 4, h, m);

const CONVERSACIONES: Conversation[] = [
  {
    id: "ana",
    title: "Ana Ruiz · Clínica San Gabriel",
    preview: "¿Me confirman la entrega del jueves?",
    at: hoy(15, 32),
    unread: 2,
  },
  {
    id: "cem",
    title: "Constructora Illimani",
    preview: "Gracias, lo reviso esta tarde.",
    at: ayer(18, 5),
  },
  {
    id: "pan",
    title: "Panadería Doña Julia",
    preview: "Adjunto el comprobante.",
    at: ayer(9, 14),
    unread: 1,
  },
];

const HILO: ChatMessage[] = [
  {
    id: "1",
    author: "Ana Ruiz",
    body: "Buenas tardes, ¿la factura 0418 ya salió?",
    at: ayer(17, 40),
  },
  {
    id: "2",
    author: "Andrés",
    body: "Sí, la emitimos ayer. Te la paso ahora.",
    at: ayer(17, 52),
    mine: true,
  },
  {
    id: "3",
    author: "Andrés",
    body: "Te dejo también el detalle de los servicios.",
    at: ayer(17, 53),
    mine: true,
  },
  { id: "4", author: "Ana Ruiz", body: "Perfecto, gracias.", at: hoy(9, 2) },
  {
    id: "5",
    author: "Ana Ruiz",
    body: "¿Me confirman la entrega del jueves?",
    at: hoy(15, 32),
    reactions: [
      { emoji: "👍", count: 2, mine: true },
      { emoji: "🔥", count: 1 },
    ],
  },
  {
    id: "6",
    author: "Andrés",
    mine: true,
    format: "html",
    at: hoy(15, 36),
    body: "<p>Quedan <strong>dos entregas</strong> el jueves:</p><ul><li>La mañana, en oficina</li><li>La tarde, en almacén</li></ul>",
    reply: { author: "Ana Ruiz", excerpt: "¿Me confirman la entrega del jueves?" },
  },
];

/** El estado real de la conversación: el hilo, la lista y el compositor se hablan. */
function Conversacion({ inicial, rich = false }: { inicial: ChatMessage[]; rich?: boolean }) {
  const [mensajes, setMensajes] = useState(inicial);
  const [abierta, setAbierta] = useState("ana");
  const [respondiendo, setRespondiendo] = useState<ChatReply | undefined>(undefined);
  return (
    <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-control border border-line bg-ground sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:grid-rows-1">
      {/* On a phone the conversations go above the thread, short; side by side from `sm`. */}
      <aside className="flex max-h-40 min-h-0 flex-col border-b border-line bg-surface sm:max-h-none sm:border-r sm:border-b-0">
        <ConversationList
          conversations={CONVERSACIONES}
          selectedId={abierta}
          onSelect={setAbierta}
          now={AHORA}
        />
      </aside>
      <section className="flex min-h-0 flex-col">
        <ChatThread
          messages={mensajes}
          now={AHORA}
          label={CONVERSACIONES.find((c) => c.id === abierta)?.title}
          onReact={(message, emoji) =>
            setMensajes((prev) =>
              prev.map((item) =>
                item.id === message.id
                  ? { ...item, reactions: toggleReaction(item.reactions, emoji) }
                  : item,
              ),
            )
          }
          onReply={(message) => setRespondiendo(replyTo(message))}
        />
        <ChatComposer
          rich={rich}
          replying={respondiendo}
          onCancelReply={() => setRespondiendo(undefined)}
          onSend={(texto) => {
            setMensajes((prev) => [
              ...prev,
              {
                id: `n${prev.length}`,
                author: "Andrés",
                body: texto,
                at: new Date(),
                mine: true,
                format: rich ? "html" : "plain",
                reply: respondiendo,
              },
            ]);
            setRespondiendo(undefined);
          }}
        />
      </section>
    </div>
  );
}

export const Conversación: Story = {
  args: { messages: HILO },
  render: () => <Conversacion inicial={HILO} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const caja = canvas.getByRole("textbox", { name: "Mensaje" });
    await expect(await canvas.findByText("dos entregas")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "👍, 2" }));
    await expect(canvas.getByRole("button", { name: "👍, 1" })).toBeVisible();
    await userEvent.type(caja, "Llegó el detalle, gracias{Enter}");
    await expect(await canvas.findByText("Llegó el detalle, gracias")).toBeVisible();
    await expect(caja).toHaveValue("");
    await userEvent.type(caja, "Línea uno{Shift>}{Enter}{/Shift}Línea dos");
    await expect(caja).toHaveValue("Línea uno\nLínea dos");
    await userEvent.click(canvas.getByRole("button", { name: "Emoji" }));
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole("button", { name: "👍" }));
    await expect(caja).toHaveValue("Línea uno\nLínea dos 👍");
    /* The play is what Storybook shows when the story opens. Leave the box empty and the
       reaction as it was written, so the thread is the example and not the test's leftovers. */
    await userEvent.clear(caja);
    await userEvent.click(canvas.getByRole("button", { name: "👍, 1" }));
    await expect(caja).toHaveValue("");
    await expect(canvas.getByRole("button", { name: "👍, 2" })).toBeVisible();
  },
};

/** El mismo hilo, con el editor: negrita, listas y un enlace. Enter sigue enviando. */
export const ConFormato: Story = {
  args: { messages: HILO },
  render: () => <Conversacion inicial={HILO} rich />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Negrita" }, { timeout: 10000 }),
    ).toBeVisible();
    await expect(canvas.getByText("dos entregas")).toBeVisible();
  },
};

export const Vacia: Story = {
  args: { messages: [] },
  render: () => <Conversacion inicial={[]} />,
};

/** Dos días y una serie larga: el hilo abre en el último mensaje, no en el primero. */
export const LeyendoHaciaArriba: Story = {
  args: { messages: [] },
  render: () => {
    const mensajes: ChatMessage[] = Array.from({ length: 30 }, (_, i) => ({
      id: `m${i}`,
      author: i % 3 === 0 ? "Ana Ruiz" : "Andrés",
      body: `Mensaje ${i + 1}: ${i % 4 === 0 ? "un texto un poco más largo para ver cómo se parte el renglón y se mantiene en la columna" : "corto"}`,
      at: new Date(2026, 10, i < 12 ? 3 : 4, 9 + (i % 9), i),
      mine: i % 3 !== 0,
    }));
    return <ChatThread messages={mensajes} now={AHORA} onLoadOlder={() => undefined} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Mensaje 30: corto")).toBeVisible();
  },
};

/* A download that works offline: the browser saves this text with the file's name. */
const ejemplo = (name: string) =>
  `data:text/plain;charset=utf-8,${encodeURIComponent(`Archivo de ejemplo: ${name}`)}`;

const CON_ARCHIVO: ChatMessage[] = [
  {
    id: "a1",
    author: "Luis David",
    body: "Brochure de la competencia",
    at: hoy(9, 34),
    files: [
      {
        id: "pdf",
        name: "Presentación · Control Facilito · MULTISERVICIOS TÉCNICOS.pdf",
        type: "application/pdf",
        size: 5_976_883,
        url: ejemplo("presentacion.pdf"),
      },
    ],
  },
  {
    id: "a2",
    author: "Andrés",
    body: "",
    at: hoy(9, 40),
    mine: true,
    pending: true,
    files: [
      {
        id: "up",
        name: "Propuesta Sincpro 2027.pdf",
        type: "application/pdf",
        size: 1_200_000,
        status: "uploading",
        progress: 45,
      },
    ],
  },
];

/**
 * **Con un archivo.** Lo que se manda va en el mensaje, debajo del texto: una tarjeta con el
 * tipo, el nombre, «PDF · 5,7 MB» y la flecha para bajarlo. El propio que todavía sube muestra
 * su avance en vez del tamaño, y no se baja hasta que el servidor lo tenga.
 */
export const ConUnArchivo: Story = {
  name: "Con un archivo",
  args: { messages: CON_ARCHIVO },
  render: () => <ChatThread messages={CON_ARCHIVO} now={AHORA} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Brochure de la competencia")).toBeVisible();
    await expect(canvas.getByText("5,7 MB")).toBeVisible();
    await expect(canvas.getAllByRole("link", { name: "Descargar" })).toHaveLength(1);
    await expect(
      canvas.getByRole("progressbar", { name: "Subiendo Propuesta Sincpro 2027.pdf" }),
    ).toBeVisible();
  },
};
