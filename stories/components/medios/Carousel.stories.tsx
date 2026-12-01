import { Carousel } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **el carrusel** — el héroe de un sitio que gira, la tira de noticias, una fila de
 * productos. Lo mueve la persona (flechas, puntos, el dedo, el mouse arrastrando, el teclado) y,
 * si se pide, gira solo: se detiene con el mouse encima, con el foco adentro, con su botón de
 * pausa, y nunca gira con «reducir movimiento». Sobre CSS scroll-snap: el servidor dibuja todas
 * las diapositivas y no hay dependencia nueva.
 */
const meta: Meta = {
  title: "3 · Componentes/Medios/Carrusel · diapositivas",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

function slide(hue: number, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300"><rect width="640" height="300" fill="hsl(${hue} 40% 86%)"/><text x="320" y="165" font-family="sans-serif" font-size="30" text-anchor="middle" fill="hsl(${hue} 45% 26%)">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const NOTICIAS = [
  { hue: 210, title: "Asamblea anual: el orden del día" },
  { hue: 150, title: "Nuevo convenio con la federación" },
  { hue: 30, title: "Inscripciones abiertas al torneo" },
  { hue: 280, title: "Se renovó la sede social" },
  { hue: 0, title: "Resultados de la elección" },
];

/** **El héroe**: una por vez, que gira sola cada 5 s y se detiene con el foco o el mouse. */
export const Heroe: Story = {
  name: "Héroe que gira",
  render: () => (
    <div className="max-w-2xl">
      <Carousel label="Destacados" autoplay={5000} loop>
        {NOTICIAS.map((news) => (
          <img
            key={news.title}
            src={slide(news.hue, news.title)}
            alt={news.title}
            className="aspect-video w-full rounded-ui-card object-cover"
          />
        ))}
      </Carousel>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region", { name: "Destacados" });
    await expect(region).toHaveAttribute("aria-roledescription", "carrusel");
    await expect(canvas.getAllByRole("group")[1]).toHaveAttribute("aria-label", "2 de 5");
    await userEvent.click(canvas.getByRole("button", { name: "Diapositiva siguiente" }));
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Ir a la diapositiva 2" })).toHaveAttribute(
        "aria-current",
        "true",
      ),
    );
    await userEvent.keyboard("{End}");
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Ir a la diapositiva 5" })).toHaveAttribute(
        "aria-current",
        "true",
      ),
    );
  },
};

/** **La tira de noticias**: una en el teléfono, dos en una tableta, tres en el escritorio. */
export const Noticias: Story = {
  render: () => (
    <Carousel label="Noticias" slidesPerView={{ base: 1, md: 2, lg: 3 }}>
      {NOTICIAS.map((news) => (
        <article
          key={news.title}
          className="flex flex-col gap-2 rounded-ui-card border border-line bg-surface p-3"
        >
          <img
            src={slide(news.hue, "")}
            alt=""
            className="aspect-video w-full rounded-control"
          />
          <h3 className="text-body font-semibold text-ink">{news.title}</h3>
        </article>
      ))}
    </Carousel>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Diapositiva anterior" })).toBeDisabled();
    await expect(canvas.getAllByRole("group")).toHaveLength(5);
  },
};
