import { Appear, Button, DrawOnScroll, EnterOnScroll, Rise } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

/**
 * Context: **el movimiento de una portada** — el titular que sube línea por línea, lo que le
 * sigue apareciendo en su paso, las reglas que dibuja el propio scroll y las secciones que
 * entran. Es el segundo registro de movimiento del sistema («A SITE'S PAGE» en `tokens.css`):
 * para una página que se lee una vez, nunca para una vista de trabajo. Todo es CSS: el
 * servidor manda el estado final, con «reducir movimiento» nada se mueve, y donde el
 * navegador no tiene `animation-timeline` las reglas simplemente están dibujadas.
 */
const meta: Meta = {
  title: "3 · Componentes/Medios/Movimiento · portada",
  parameters: {
    layout: "fullscreen",
    /* What enters with the scroll is measured by axe at whatever point of its entrance the
       window leaves it — half transparent at the edge. Its final state is the same tokens
       as every card of the system, checked everywhere else. */
    a11y: { context: { exclude: ['[data-ui="enter-on-scroll"]'] } },
  },
};

/** The entrance on load is over: axe then reads the final colours, not a frame of it. Only
 *  the time-based animations — a scroll-driven one finishes when the person scrolls. */
async function entranceOver(root: HTMLElement) {
  await Promise.all(
    root
      .getAnimations({ subtree: true })
      .filter((animation) => animation.timeline instanceof DocumentTimeline)
      .map((animation) => animation.finished),
  );
}

export default meta;
type Story = StoryObj;

const PASOS = [
  { titulo: "Busca al profesional", texto: "Por su nombre o su número de matrícula." },
  { titulo: "Mira su estado", texto: "Habilitado, en trámite o suspendido, al día de hoy." },
  { titulo: "Descarga la constancia", texto: "Firmada por el colegio, para tu expediente." },
];

function Portada() {
  return (
    <div className="flex flex-col bg-ground">
      <header className="bg-chrome px-6 pt-16 pb-14 text-chrome-ink sm:px-12 sm:pt-24 sm:pb-20">
        <p className="text-meta font-medium text-chrome-accent">
          Guía oficial de profesionales
        </p>
        <h1 className="mt-3 max-w-3xl text-hero font-semibold text-balance">
          <Rise lines={["¿Tu auditor está", "habilitado para ejercer?"]} />
        </h1>
        <Appear step={2} as="p">
          <span className="mt-5 block max-w-2xl text-lead text-chrome-muted">
            Antes de contratar una auditoría, verifica en el registro del colegio que el
            profesional está colegiado y en regla.
          </span>
        </Appear>
        <Appear step={3}>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button role="primary" size="lg" surface="chrome">
              Verificar ahora
            </Button>
          </div>
        </Appear>
      </header>
      <section className="flex flex-col gap-3 px-6 py-16 sm:px-12">
        <h2 className="text-display font-semibold text-ink">Cómo funciona</h2>
        <DrawOnScroll>
          <span className="block h-1 w-24 rounded-pill bg-accent" />
        </DrawOnScroll>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3">
          {PASOS.map((paso, at) => (
            <EnterOnScroll key={paso.titulo} as="li">
              <div className="flex h-full flex-col gap-2 rounded-ui-card border border-ui-card-border bg-ui-card p-5">
                <span className="text-figure font-semibold text-primary tabular-nums">
                  {at + 1}
                </span>
                <span className="text-title font-semibold text-ink">{paso.titulo}</span>
                <span className="text-body text-muted">{paso.texto}</span>
              </div>
            </EnterOnScroll>
          ))}
        </ol>
      </section>
      <section className="flex gap-6 px-6 pb-24 sm:px-12">
        <DrawOnScroll axis="y">
          <span className="block h-64 w-1 rounded-pill bg-primary" />
        </DrawOnScroll>
        <div className="flex flex-col gap-10">
          {[
            "1987 · Fundación",
            "2004 · Primer registro digital",
            "2026 · Constancia en línea",
          ].map((hito) => (
            <EnterOnScroll key={hito}>
              <p className="text-title font-semibold text-ink">{hito}</p>
            </EnterOnScroll>
          ))}
        </div>
      </section>
    </div>
  );
}

/** **La portada**: el titular sube, lo que sigue aparece en su paso, y al bajar se dibujan
 *  la regla y la línea del tiempo. */
export const Portada_: Story = {
  name: "Portada",
  render: () => <Portada />,
  play: async ({ canvasElement }) => {
    await entranceOver(canvasElement);
    const canvas = within(canvasElement);
    /* Un lector oye el titular entero, con su espacio entre líneas. */
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(
      "¿Tu auditor está habilitado para ejercer?",
    );
  },
};

/** **En el teléfono**: cada línea que no entra sigue envolviéndose dentro de su máscara. */
export const Telefono: Story = {
  name: "Portada en el teléfono",
  render: () => <Portada />,
  globals: { viewport: { value: "telefono", isRotated: false } },
  play: async ({ canvasElement }) => entranceOver(canvasElement),
};
