import { StoryBar, type StoryPerson, StoryRing, StoryViewer } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **las historias** de una comunidad — la fila de anillos arriba del inicio del portal
 * y el visor a pantalla completa: barras de progreso, tocar a la derecha o a la izquierda (o
 * las flechas), mantener para pausar (o Espacio), Escape o deslizar hacia abajo para cerrar.
 * Imágenes y `<video>`, un texto y un enlace. `onSeen` por cada una: la aplicación las marca.
 */
const meta: Meta = {
  title: "3 · Componentes/Medios/Historias · anillos y visor",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

function frame(hue: number, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640"><rect width="360" height="640" fill="hsl(${hue} 45% 40%)"/><text x="180" y="330" font-family="sans-serif" font-size="28" text-anchor="middle" fill="white">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const NOW = new Date("2026-12-01T12:00:00");

const PEOPLE: readonly StoryPerson[] = [
  {
    id: "club",
    name: "Club Sede",
    items: [
      {
        id: "c1",
        src: frame(210, "Torneo"),
        alt: "Afiche del torneo",
        when: "2026-12-01T09:00:00",
        caption: "Inscripciones hasta el viernes",
        action: { label: "Inscribirme", href: "#inscripcion" },
      },
      {
        id: "c2",
        src: frame(150, "Sede"),
        alt: "La sede renovada",
        when: "2026-12-01T10:00:00",
      },
    ],
  },
  {
    id: "ana",
    name: "Ana Quispe",
    items: [{ id: "a1", src: frame(30, "Hola"), alt: "Saludo de Ana" }],
  },
  {
    id: "luis",
    name: "Luis Mamani",
    seen: true,
    items: [{ id: "l1", src: frame(280, "Gol"), alt: "El gol del domingo" }],
  },
];

function Portal() {
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  return (
    <div className="flex flex-col gap-3">
      <StoryBar
        people={PEOPLE}
        onOpen={(at) => {
          setPerson(at);
          setOpen(true);
        }}
      />
      <p className="text-meta text-muted">Vistas: {seen.join(", ") || "ninguna"}</p>
      <StoryViewer
        people={PEOPLE}
        open={open}
        personIndex={person}
        onPersonChange={setPerson}
        onClose={() => setOpen(false)}
        onSeen={(_, item) => setSeen((all) => (all.includes(item) ? all : [...all, item]))}
        now={NOW}
      />
    </div>
  );
}

/** **El inicio del portal**: tocar un anillo abre sus historias; «Siguiente» avanza, Escape cierra. */
export const Portal_: Story = {
  name: "En el portal",
  render: () => <Portal />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Historias de Club Sede/ }));
    const viewer = within(document.body);
    const dialog = await viewer.findByRole("dialog", { name: "Historias de Club Sede" });
    await expect(within(dialog).getByRole("link", { name: "Inscribirme" })).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Pausar" }));
    await expect(within(dialog).getByRole("button", { name: "Reproducir" })).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(canvas.getByText(/c1, c2/)).toBeInTheDocument());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(viewer.queryByRole("dialog")).toBeNull());
  },
};

/** **Un anillo**: nuevo (anillo de color, más grueso, y «nuevas» dicho) y visto (una línea). */
export const Anillo: Story = {
  render: () => (
    <div className="flex gap-4">
      <StoryRing name="Ana Quispe" />
      <StoryRing name="Luis Mamani" seen />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("nuevas")).toBeInTheDocument();
    await expect(canvas.getByText("vistas")).toBeInTheDocument();
  },
};
