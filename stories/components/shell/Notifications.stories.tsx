import { NotificationBell, type NotificationItem, NotificationPanel } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarDays, CreditCard } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **el centro de notificaciones** para el encabezado de cualquier sitio — no sólo la
 * barra oscura del ERP (ésa es `Inbox`). La campana con el número sin leer y el panel agrupado
 * en «Hoy» / «Anteriores», con una cara o un ícono, el punto de no leído, una acción por ítem,
 * «Marcar todo como leído», «Ver más» y el estado vacío. Controlado: no trae nada por su cuenta.
 */
const meta: Meta = {
  title: "3 · Componentes/Shell/Notificaciones · campana y panel",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

const NOW = new Date("2026-12-01T12:00:00");

const ITEMS: readonly NotificationItem[] = [
  {
    id: "n1",
    title: "Ana Quispe comentó tu publicación",
    detail: "«¡Nos vemos en la asamblea!»",
    when: "2026-12-01T11:40:00",
    unread: true,
    avatar: { name: "Ana Quispe" },
    action: { label: "Responder", onPress: () => {} },
  },
  {
    id: "n2",
    title: "Tu cuota de diciembre está pendiente",
    when: "2026-12-01T08:00:00",
    unread: true,
    tone: "warn",
    icon: CreditCard,
  },
  {
    id: "n3",
    title: "Se publicó el calendario del torneo",
    when: "2026-11-28T18:00:00",
    icon: CalendarDays,
  },
];

function Encabezado() {
  const [items, setItems] = useState(ITEMS);
  const unread = items.filter((item) => item.unread === true).length;
  const read = (id?: string) =>
    setItems((all) =>
      all.map((one) => (id === undefined || one.id === id ? { ...one, unread: false } : one)),
    );
  return (
    <header className="flex items-center justify-between rounded-ui-card border border-line bg-surface px-4 py-2">
      <span className="text-body font-semibold text-ink">Club Sede</span>
      <NotificationBell unread={unread}>
        {(close) => (
          <NotificationPanel
            items={items}
            now={NOW}
            onRead={read}
            onOpen={close}
            onReadAll={() => read()}
            onMore={() => {}}
          />
        )}
      </NotificationBell>
    </header>
  );
}

/** **En el encabezado de un sitio**: la campana con «2»; «Marcar todo como leído» la apaga. */
export const EnElEncabezado: Story = {
  name: "En el encabezado",
  render: () => <Encabezado />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Notificaciones: 2" }));
    const panel = within(await within(document.body).findByRole("dialog"));
    /* The popover fades in: visible once its entrance ends. */
    await waitFor(() => expect(panel.getByRole("region", { name: "Hoy" })).toBeVisible());
    await expect(panel.getByRole("region", { name: "Anteriores" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Responder" })).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Marcar todo como leído" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Notificaciones" })).toBeInTheDocument(),
    );
  },
};

/** **Nada nuevo**: el estado vacío, sin «Ver más» ni «Marcar todo». */
export const Vacio: Story = {
  name: "Vacío",
  render: () => (
    <div className="max-w-sm rounded-ui-card border border-line bg-surface">
      <NotificationPanel items={[]} now={NOW} onMore={() => {}} onReadAll={() => {}} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nada nuevo por acá")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Ver más" })).toBeNull();
  },
};
