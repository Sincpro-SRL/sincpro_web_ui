import { Ribbon } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **la cinta** — portadas, logos o testimonios que pasan solos en bucle. Sin saltos:
 * cada copia mide exactamente un período (el espacio va también después del último), y se
 * repite tantas veces como el ancho pide, así una lista corta en una pantalla ancha no deja
 * un hueco. Las copias son `aria-hidden` e `inert`: un lector la oye una vez, Tab pasa por
 * cada enlace una vez. Se detiene con el mouse encima, con el foco adentro y con su botón de
 * pausa (un dedo no tiene hover). Con «reducir movimiento», y en el servidor, es una fila que
 * se desliza a mano.
 */
const meta: Meta = {
  title: "3 · Componentes/Medios/Cinta · en bucle",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

function portada(hue: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 62%)"/><stop offset="1" stop-color="hsl(${hue + 30} 50% 34%)"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><circle cx="300" cy="80" r="46" fill="hsl(${hue} 60% 85% / .5)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const ALBUMES = [
  { hue: 210, titulo: "Asamblea anual 2026" },
  { hue: 150, titulo: "Juramento de nuevos colegiados" },
  { hue: 30, titulo: "Curso de auditoría forense" },
  { hue: 280, titulo: "Aniversario del colegio" },
  { hue: 0, titulo: "Torneo interinstitucional" },
];

function Album({ hue, titulo }: { hue: number; titulo: string }) {
  return (
    <a
      href="#galeria"
      className="group relative block w-64 overflow-hidden rounded-ui-card bg-chrome focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-80"
    >
      <img
        src={portada(hue)}
        alt=""
        className="aspect-4/3 w-full object-cover transition-[scale] duration-(--duration-panel) group-hover:scale-105"
      />
      <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-chrome to-transparent px-4 pt-10 pb-3 text-title font-semibold text-chrome-ink">
        {titulo}
      </span>
    </a>
  );
}

/** **La galería de un sitio**: las portadas pasan despacio; el mouse, el foco o el botón la
 *  detienen. */
export const Galeria: Story = {
  name: "Galería que pasa",
  render: () => (
    <div className="bg-ground py-10">
      <Ribbon label="Galería del colegio" speed="slow">
        {ALBUMES.map((album) => (
          <Album key={album.titulo} {...album} />
        ))}
      </Ribbon>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region", { name: "Galería del colegio" });
    await waitFor(() => expect(region).toHaveAttribute("data-moving"));
    /* La lista se lee una vez: las copias no tienen nombre ni parada de Tab. */
    await expect(canvas.getAllByRole("link")).toHaveLength(ALBUMES.length);
    const copies = region.querySelectorAll('[data-ui="ribbon.copy"]');
    await expect(copies.length).toBeGreaterThan(0);
    for (const copy of copies) {
      await expect(copy).toHaveAttribute("aria-hidden", "true");
      await expect(copy).toHaveAttribute("inert");
    }
    await userEvent.click(canvas.getByRole("button", { name: "Pausar la cinta" }));
    await expect(region).toHaveAttribute("data-paused");
    await userEvent.click(canvas.getByRole("button", { name: "Reanudar la cinta" }));
    await expect(region).not.toHaveAttribute("data-paused");
  },
};

const MARCAS = [
  "Banco Unión",
  "Cooperativa San Martín",
  "Minera Andina",
  "Alcaldía",
  "UTO",
  "Fedecomin",
];

/** **Dos filas que se cruzan**, con marcas cortas: la lista no llena el ancho y se repite las
 *  veces necesarias para que no quede un hueco. */
export const Marcas: Story = {
  name: "Logos que se cruzan",
  render: () => (
    <div className="flex flex-col gap-4 bg-surface py-10">
      {(["left", "right"] as const).map((direction) => (
        <Ribbon
          key={direction}
          label={`Confían en nosotros (${direction})`}
          direction={direction}
          gap="lg"
        >
          {MARCAS.map((marca) => (
            <span
              key={marca}
              className="flex h-14 items-center rounded-control border border-line px-5 text-lead font-semibold whitespace-nowrap text-muted"
            >
              {marca}
            </span>
          ))}
        </Ribbon>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [first] = within(canvasElement).getAllByRole("region");
    await waitFor(() => expect(first).toHaveAttribute("data-moving"));
    /* La pista cubre la ventana más un período: nunca se ve su final. */
    const track = first!.querySelector<HTMLElement>(".ribbon-track")!;
    const viewport = first!.querySelector<HTMLElement>('[data-ui="ribbon.viewport"]')!;
    const period = first!.querySelector<HTMLElement>('[data-ui="ribbon.list"]')!.offsetWidth;
    await expect(track.scrollWidth).toBeGreaterThanOrEqual(viewport.clientWidth + period);
  },
};

/** **En el teléfono**: una portada y media a la vista. */
export const Telefono: Story = {
  name: "Galería en el teléfono",
  render: Galeria.render,
  globals: { viewport: { value: "telefono", isRotated: false } },
};
