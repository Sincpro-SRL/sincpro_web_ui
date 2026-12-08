import {
  Activity,
  type ActivityAlert,
  type ActivityEvent,
  type ActivityPlan,
  addToThread,
  Button,
  type ChatReply,
  type Message,
  MessageComposer,
  type MessageKind,
  replyTo,
  ThreadPanel,
  ToastProvider,
  toggleReaction,
  useActivity,
  writeANote,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Phone } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **todo lo que rodea a un registro, en una línea de tiempo.** Arriba lo que es
 * cierto AHORA —los avisos, con su acción—; abajo lo que PASÓ —la conversación, con su
 * compositor, y el historial—, lo más nuevo primero. Cada parte se pliega sola: el
 * historial de un registro con seis meses encima es largo, y plegarlo es cómo la
 * conversación queda a mano. Partes por TIPO y no por día porque un aviso no tiene fecha:
 * es un estado, y agruparlo por día lo escondería en el día en que nació.
 *
 * En un registro (`Record.Activity`) va a la DERECHA de la hoja, unida a ella, cuando la
 * página es ancha —y ahí es también el carril de las notas de cada campo— y DEBAJO cuando
 * no; acá, suelta, se ve en las dos formas según el ancho del lienzo. Las notas alineadas
 * con su campo se ven en `4 · Vistas/Registro`.
 */
const meta = {
  title: "3 · Componentes/Actividad/Avisos, conversación e historial",
  component: Activity,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Todo lo que rodea a un registro, en una línea de tiempo con partes que se pliegan: sus avisos (lo que es cierto ahora, con su acción), la conversación y el historial. A la derecha de la hoja cuando la página es ancha, debajo cuando no. Plegada sigue diciendo cuántos avisos y cuántas entradas hay.",
      },
    },
  },
} satisfies Meta<typeof Activity>;

export default meta;
type Story = StoryObj<typeof meta>;

/* La historia de UNA factura: FAC/2026/0118, de Distribuidora Andina S.R.L. */
const EVENTOS: ActivityEvent[] = [
  {
    id: "e1",
    label: "se creó el borrador de la factura",
    at: "2026-10-02T14:10:00Z",
    by: "Andrés Gutiérrez",
    detail: "3 líneas · Bs. 14.300,00",
  },
  {
    id: "e2",
    label: "cambió de estado",
    at: "2026-10-03T09:30:00Z",
    tone: "info",
    by: "Josefa Muñoz",
    moved: { from: "borrador", to: "publicada" },
  },
  {
    id: "e3",
    label: "se envió por correo al cliente",
    at: "2026-10-03T09:31:00Z",
    tone: "info",
    detail: "a compras@distribuidoraandina.com.bo · con el PDF y el XML",
  },
  {
    id: "e4",
    label: "se registró un pago parcial",
    at: "2026-10-12T16:45:00Z",
    tone: "good",
    by: "Carla Rojas",
    moved: { from: "publicada", to: "pago parcial" },
    detail: "Bs. 5.000,00 por transferencia al Banco Nacional de Bolivia",
  },
  {
    id: "e5",
    label: "venció sin el pago completo",
    at: "2026-10-25T00:00:00Z",
    tone: "bad",
    moved: { from: "pago parcial", to: "vencida" },
    error:
      "Saldo pendiente de Bs. 9.300,00 al vencimiento (25/10/2026). El cliente tiene otras 2 facturas vencidas por Bs. 21.480,00 en total.",
  },
];

const MENSAJES: Message[] = [
  {
    id: "m1",
    author: "Carla Rojas",
    at: "2026-10-27T08:35:00Z",
    mine: true,
    body: "La factura venció con Bs. 9.300 pendientes. ¿Les damos los 15 días extra que pidieron en la reunión o bloqueamos los pedidos nuevos hasta que paguen?",
    reactions: [
      { emoji: "👍", count: 2, mine: true },
      { emoji: "👀", count: 1 },
    ],
  },
  {
    id: "m2",
    author: "Josefa Muñoz",
    at: "2026-10-27T09:02:00Z",
    internal: true,
    body: "Démosles los 15 días, pero sin pedidos nuevos a crédito mientras tanto. Ya tienen dos más vencidas.",
  },
  {
    id: "m3",
    author: "Compras Andina",
    at: "2026-10-27T11:20:00Z",
    format: "html",
    body: "<p>Recibido. El directorio pide <strong>15 días</strong> y esto:</p><ul><li>Sin pedidos nuevos a crédito</li><li>El saldo en dos transferencias</li></ul>",
    reply: {
      author: "Carla Rojas",
      excerpt: "¿Les damos los 15 días extra que pidieron?",
    },
  },
];

const FORMAS: MessageKind[] = [
  {
    id: "message",
    label: "Enviar mensaje",
    channel: "mail",
    recipients: ["compras@distribuidoraandina.com.bo", "cobranzas@sincpro.com.bo"],
    hint: "Lo lee el cliente.",
  },
  writeANote(),
  {
    id: "whatsapp",
    label: "WhatsApp",
    channel: "whatsapp",
    recipients: ["+591 700 12345"],
    hint: "Sale por WhatsApp.",
  },
];

const AVISOS: ActivityAlert[] = [
  {
    tone: "warn",
    title: "Vencida hace 5 días",
    children: "Quedan Bs. 9.300,00 pendientes desde el 25/10/2026.",
    action: (
      <Button role="ghost" size="sm">
        Registrar pago
      </Button>
    ),
  },
  {
    tone: "info",
    children: "El cliente tiene otras 2 facturas vencidas por Bs. 21.480,00.",
  },
];

/* The record beside the panel. `@container/page` is what `Record` declares: the same query
   puts the panel at the RIGHT of the record when the canvas is wide and below when not. */
function Escenario({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container/page bg-ground p-8 max-sm:p-3">
      <div className="flex flex-col gap-3 @beside/page:flex-row @beside/page:items-stretch @beside/page:gap-0">
        <div className="min-w-0 flex-1 rounded-box border border-line bg-surface p-4 @beside/page:rounded-r-none">
          <p className="text-body text-muted">La factura FAC/2026/0118.</p>
        </div>
        <div className="min-w-0 @beside/page:flex @beside/page:shrink-0">{children}</div>
      </div>
    </div>
  );
}

/** Lo normal: los avisos arriba, después la conversación y el historial. */
export const TodoJunto: Story = {
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    const [messages, setMessages] = useState(MENSAJES);
    const [respondiendo, setRespondiendo] = useState<ChatReply | undefined>(undefined);
    return (
      <Escenario>
        <Activity
          open={panel.open}
          onToggle={panel.toggle}
          alerts={AVISOS}
          events={EVENTOS}
          messages={messages}
          onReact={(message, emoji) =>
            setMessages((prev) =>
              prev.map((item) =>
                item.id === message.id
                  ? { ...item, reactions: toggleReaction(item.reactions, emoji) }
                  : item,
              ),
            )
          }
          onReply={(message) => setRespondiendo(replyTo(message))}
          composer={
            <MessageComposer
              kinds={FORMAS}
              rich
              replying={respondiendo}
              onCancelReply={() => setRespondiendo(undefined)}
              onSend={(body) => {
                setMessages((prev) => [
                  {
                    id: `n${prev.length}`,
                    author: "Carla Rojas",
                    at: new Date().toISOString(),
                    mine: true,
                    body,
                    format: "html",
                    reply: respondiendo,
                  },
                  ...prev,
                ]);
                setRespondiendo(undefined);
              }}
            />
          }
        />
      </Escenario>
    );
  },
};

/** Sólo historial, que es lo que hay sin servicio de mensajes: sin `messages` no hay
 *  conversación que mostrar — ni vacía, porque «nadie escribió» sería mentira. */
export const SoloHistorial: Story = {
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    return (
      <Escenario>
        <Activity open={panel.open} onToggle={panel.toggle} events={EVENTOS} />
      </Escenario>
    );
  },
};

/** Plegada sigue contestando «¿hay algo?» y «¿cuántos?»: los avisos con su tono, los
 *  mensajes y el historial. Al costado es una columna angosta; debajo, una barra. */
export const Plegado: Story = {
  args: { open: false, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(false);
    return (
      <Escenario>
        <Activity
          open={panel.open}
          onToggle={panel.toggle}
          alerts={AVISOS}
          events={EVENTOS}
          messages={MENSAJES}
        />
      </Escenario>
    );
  },
};

/** Un registro recién creado: nadie escribió y no pasó nada. Cada parte dice SU vacío
 *  —«todavía nadie escribió» no es lo mismo que «todavía no se registró nada»—, y el
 *  compositor ya está abierto: el canal se elige encima del campo, no en lugar de él. */
export const Vacio: Story = {
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    return (
      <Escenario>
        <Activity
          open={panel.open}
          onToggle={panel.toggle}
          events={[]}
          messages={[]}
          composer={<MessageComposer kinds={FORMAS} onSend={() => {}} />}
        />
      </Escenario>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The box is there before any channel is pressed. */
    await expect(canvas.getByRole("textbox", { name: "Enviar mensaje" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "Cómo se envía" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Registrar una nota" }));
    await expect(canvas.getByText("Nota interna: no sale de acá")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Registrar una nota" })).toBeVisible();
  },
};

/** Siempre debajo (`layout="below"`): para un registro que se edita más de lo que se
 *  lee, donde la hoja necesita todo el ancho. */
export const SiempreDebajo: Story = {
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    return (
      <div className="flex flex-col gap-3 bg-ground p-8 max-sm:p-3">
        <div className="rounded-box border border-line bg-surface p-4">
          <p className="text-body text-muted">La factura FAC/2026/0118.</p>
        </div>
        <Activity
          layout="below"
          open={panel.open}
          onToggle={panel.toggle}
          events={EVENTOS}
          messages={MENSAJES}
        />
      </div>
    );
  },
};

/* An edit, as an audit reads it: who, when, and each field as it was → as it is. */
const EDICIONES: ActivityEvent[] = [
  {
    id: "c1",
    label: "Se registró el colegiado",
    at: "2026-11-18T03:10:00Z",
    moved: { to: "activo" },
  },
  {
    id: "c2",
    label: "Se editaron sus datos",
    at: "2026-11-18T04:16:00Z",
    by: "Carla Rojas",
    changes: [{ field: "Observación", from: "", to: "test" }],
  },
  {
    id: "c3",
    label: "Se actualizó el contacto",
    at: "2026-11-18T04:58:00Z",
    by: "Josefa Muñoz",
    changes: [
      { field: "Teléfono", from: "70012345", to: "70098765" },
      { field: "Correo", from: "jperez@gmail.com", to: "juan.perez@colegio.org.bo" },
      { field: "Dirección", from: "Av. Ballivián 123, Cochabamba", to: "" },
      { field: "Especialidad", from: "Medicina general", to: "Pediatría" },
      { field: "Matrícula", from: "MP-2210", to: "MP-2210-A" },
    ],
  },
];

/**
 * **Un cambio que se puede auditar.** Cada edición dice QUIÉN (en tinta, no en el gris de la
 * fecha), CUÁNDO y, debajo, a la vista sin tocar nada, cada campo como ERA → como ES: lo de
 * antes tachado y apagado, lo de ahora en tinta. Un campo vacío dice «vacío», no «—». Una
 * edición de muchos campos muestra tres y abre el resto. Antes era una línea gris dentro del
 * detalle plegado: «Observación: — → test».
 */
export const CambiosAuditables: Story = {
  name: "Cambios auditables",
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    return (
      <Escenario>
        <Activity open={panel.open} onToggle={panel.toggle} events={EDICIONES} />
      </Escenario>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The diff is in sight without opening anything. */
    await expect(await canvas.findByText("Observación")).toBeVisible();
    await expect(canvas.getByText("test")).toBeVisible();
    /* Empty is a word, and the old value is a deletion. */
    await expect(canvas.getAllByText("vacío").length).toBeGreaterThan(0);
    await expect(canvas.getByText("70012345").closest("del")).not.toBeNull();
    /* Five changes: three shown, the rest one press away. */
    await expect(canvas.queryByText("Matrícula")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Ver los 5 cambios" }));
    await expect(canvas.getByText("Matrícula")).toBeVisible();
  },
};

/* A download that works offline: the browser saves this text with the file's name. */
const ejemplo = (name: string) =>
  `data:text/plain;charset=utf-8,${encodeURIComponent(`Archivo de ejemplo: ${name}`)}`;

const CON_COMPROBANTE: Message[] = [
  {
    id: "p1",
    author: "Andrés Gutiérrez",
    at: "2026-11-17T06:35:00Z",
    mine: true,
    body: "adjunto comprobante",
    files: [
      {
        id: "f1",
        name: "receipt_c0f86abf-e9b1-45f8-b46a-f9cc86e6c809.pdf",
        type: "application/pdf",
        size: 184_320,
        url: ejemplo("receipt.pdf"),
      },
    ],
  },
  {
    id: "p2",
    author: "Carla Rojas",
    at: "2026-11-17T07:10:00Z",
    internal: true,
    body: "",
    files: [
      {
        id: "f2",
        name: "Extracto BNB noviembre.xlsx",
        size: 48_200,
        url: ejemplo("extracto.xlsx"),
      },
    ],
  },
];

/**
 * **Un mensaje con su comprobante** — el chatter de una factura pagada. Lo que un mensaje lleva
 * va debajo de lo que dice, como una tarjeta: el tipo, el nombre, «PDF · 180 KB» y la flecha
 * para bajarlo. Una nota puede ser sólo su archivo. Abrirlo (`onOpenFile`) y bajarlo por código
 * (`onDownloadFile`) los decide la aplicación; sin ellos, el archivo con `url` se baja por enlace.
 */
export const ConUnComprobante: Story = {
  name: "Un mensaje con su comprobante",
  args: { open: true, onToggle: () => {} },
  render: function Render() {
    const panel = useActivity(true);
    return (
      <Escenario>
        <Activity
          open={panel.open}
          onToggle={panel.toggle}
          messages={CON_COMPROBANTE}
          onOpenFile={() => {}}
        />
      </Escenario>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("adjunto comprobante")).toBeVisible();
    await expect(
      canvas.getByRole("button", {
        name: "receipt_c0f86abf-e9b1-45f8-b46a-f9cc86e6c809.pdf",
      }),
    ).toBeVisible();
    /* A note that is only its file: no empty bubble, the card alone. */
    await expect(
      canvas.getByRole("button", { name: "Extracto BNB noviembre.xlsx" }),
    ).toBeVisible();
    await expect(canvas.getAllByRole("link", { name: "Descargar" })).toHaveLength(2);
  },
};

/* ── El chatter completo ───────────────────────────────────────────────────── */

const AHORA = new Date(2026, 11, 7, 12, 0);
const hoyA = (h: number, m: number) => new Date(2026, 11, 7, h, m);

const PLANES: ActivityPlan[] = [
  {
    id: "p1",
    label: "Llamar a Compras Andina por el saldo",
    due: new Date(2026, 11, 5, 10, 0),
    assignee: "Carla Rojas",
    icon: Phone,
  },
  {
    id: "p2",
    label: "Enviar el estado de cuenta actualizado",
    due: hoyA(17, 0),
    assignee: "Josefa Muñoz",
  },
  {
    id: "p3",
    label: "Revisar el límite de crédito",
    due: new Date(2026, 11, 12, 9, 0),
    note: "Si no pagan, bajarlo a Bs. 20.000.",
  },
];

/* A morning of small edits: one line, «4 cambios de Josefa Muñoz». */
const RONDA: ActivityEvent[] = [
  {
    id: "r1",
    label: "cambió el plazo de pago",
    at: hoyA(9, 0),
    by: "Josefa Muñoz",
    changes: [{ field: "Plazo", from: "30 días", to: "45 días" }],
  },
  {
    id: "r2",
    label: "cambió la referencia",
    at: hoyA(9, 2),
    by: "Josefa Muñoz",
    changes: [{ field: "Referencia", from: "OC-118", to: "OC-118-B" }],
  },
  {
    id: "r3",
    label: "cambió el vendedor",
    at: hoyA(9, 4),
    by: "Josefa Muñoz",
    changes: [{ field: "Vendedor", from: "Carla Rojas", to: "Luis David" }],
  },
  {
    id: "r4",
    label: "cambió la nota",
    at: hoyA(9, 5),
    by: "Josefa Muñoz",
    changes: [{ field: "Nota", to: "Entregar en almacén" }],
  },
];

const CHARLA: Message[] = [
  {
    id: "c1",
    author: "Carla Rojas",
    mine: true,
    at: hoyA(10, 0),
    pinned: true,
    body: "Acordado: 15 días más, sin pedidos nuevos a crédito hasta que salden.",
    thread: { count: 2, lastAt: hoyA(10, 40), participants: ["Josefa Muñoz", "Luis David"] },
  },
  {
    id: "c2",
    author: "Josefa Muñoz",
    internal: true,
    at: hoyA(11, 0),
    body: "Ojo que tienen otra factura por vencer el viernes.",
  },
  {
    id: "c3",
    author: "Josefa Muñoz",
    internal: true,
    at: hoyA(11, 2),
    body: "La FAC/2026/0131.",
  },
];

const RESPUESTAS: Message[] = [
  {
    id: "t1",
    author: "Josefa Muñoz",
    at: hoyA(10, 20),
    body: "De acuerdo. ¿Lo comunicás vos?",
  },
  { id: "t2", author: "Luis David", at: hoyA(10, 40), body: "Les escribo hoy a la tarde." },
];

function ChatterDemo() {
  const panel = useActivity(true);
  const [mensajes, setMensajes] = useState(CHARLA);
  const [planes, setPlanes] = useState(PLANES);
  const [hiloAbierto, setHiloAbierto] = useState<string | null>(null);
  const [respuestas, setRespuestas] = useState(RESPUESTAS);
  const cambiar = (id: string, change: (m: Message) => Message) =>
    setMensajes((prev) => prev.map((m) => (m.id === id ? change(m) : m)));
  return (
    <ToastProvider>
      <Escenario>
        <Activity
          open={panel.open}
          onToggle={panel.toggle}
          now={AHORA}
          planned={planes}
          onPlanDone={(plan) => setPlanes((prev) => prev.filter((p) => p.id !== plan.id))}
          events={[...RONDA, ...EVENTOS]}
          messages={mensajes}
          onReact={(m, emoji) =>
            cambiar(m.id, (x) => ({ ...x, reactions: toggleReaction(x.reactions, emoji) }))
          }
          onEdit={(m, body) => cambiar(m.id, (x) => ({ ...x, body, editedAt: new Date() }))}
          onDelete={(m) => {
            cambiar(m.id, (x) => ({ ...x, deleted: true }));
            return () => cambiar(m.id, (x) => ({ ...x, deleted: false }));
          }}
          onPin={(m, pinned) => cambiar(m.id, (x) => ({ ...x, pinned }))}
          onOpenThread={(m) => setHiloAbierto(hiloAbierto === m.id ? null : m.id)}
          threadOf={(m) =>
            m.id !== hiloAbierto ? null : (
              <ThreadPanel
                look="inline"
                root={m}
                replies={respuestas}
                onClose={() => setHiloAbierto(null)}
                onSend={(body) => {
                  const nueva: Message = {
                    id: `t${respuestas.length + 1}`,
                    author: "Carla Rojas",
                    mine: true,
                    at: AHORA,
                    body,
                  };
                  setRespuestas((prev) => [...prev, nueva]);
                  cambiar(m.id, (x) => ({ ...x, thread: addToThread(x.thread, nueva) }));
                }}
              />
            )
          }
          composer={
            <MessageComposer
              kinds={FORMAS}
              attach
              onSend={(body, kind) =>
                setMensajes((prev) => [
                  ...prev,
                  {
                    id: `n${prev.length}`,
                    author: "Carla Rojas",
                    mine: true,
                    at: AHORA,
                    body,
                    internal: kind.channel === "note",
                  },
                ])
              }
            />
          }
        />
      </Escenario>
    </ToastProvider>
  );
}

/**
 * **El chatter completo.** Arriba «Lo próximo»: lo planificado, lo vencido primero y dicho
 * en palabras, cada uno con «Marcar como hecha». Después lo fijado, que se abre en su
 * mensaje. En la línea de tiempo, los mensajes de una misma persona seguidos comparten
 * cara y nombre; las cuatro ediciones de una mañana son una línea («4 cambios de Josefa
 * Muñoz») que se abre; el hilo de un mensaje se abre DEBAJO de él, con su caja. Lo propio
 * se edita en su lugar y se borra con «Deshacer».
 */
export const ChatterCompleto: Story = {
  name: "Chatter completo",
  args: { open: true, onToggle: () => {} },
  render: () => <ChatterDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const proximo = await canvas.findByRole(
      "region",
      { name: "Lo próximo" },
      { timeout: 10000 },
    );
    await expect(within(proximo).getByText("Vencida")).toBeVisible();
    await userEvent.click(
      within(proximo).getAllByRole("button", { name: "Marcar como hecha" })[0]!,
    );
    await waitFor(() =>
      expect(within(proximo).queryByText("Llamar a Compras Andina por el saldo")).toBeNull(),
    );

    const pliegue = canvas.getByRole("button", { name: /4 cambios de Josefa Muñoz/ });
    await userEvent.click(pliegue);
    await expect(canvas.getByText("cambió el plazo de pago")).toBeVisible();
    await userEvent.click(pliegue);

    await userEvent.click(
      await canvas.findByRole("button", { name: /2 respuestas/ }, { timeout: 10000 }),
    );
    const hilo = await canvas.findByRole("region", { name: "Hilo" });
    await expect(within(hilo).getByText("Les escribo hoy a la tarde.")).toBeVisible();
    await userEvent.type(within(hilo).getByRole("textbox"), "Listo, quedó avisado.{Enter}");
    await expect(await within(hilo).findByText("Listo, quedó avisado.")).toBeVisible();
    await expect(canvas.getByRole("button", { name: /3 respuestas/ })).toBeVisible();
    await userEvent.click(within(hilo).getByRole("button", { name: "Ocultar el hilo" }));
    await expect(canvas.queryByRole("region", { name: "Hilo" })).toBeNull();
  },
};
