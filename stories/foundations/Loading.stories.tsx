import { Button, lazyComponent, Skeleton } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/* ==================================================================== *
 *  LO QUE SE DESCARGA AL USARLO — un mapa, un editor, un plano.
 *
 *  Una pieza pesada va en su propio archivo y se pide la primera vez que se
 *  DIBUJA: `lazyComponent(() => import(…), LoQueSeVeMientras)`. Se usa como el
 *  componente que es, con sus props y su tipo; el hueco lo guarda lo que se
 *  escribe al lado, que recibe las mismas props.
 *
 *  Escrito a mano con `lazy` y `Suspense`, dos cosas se notan en la pantalla:
 *  React retiene 300 ms lo que viene después de un «cargando…», aunque haya
 *  llegado en 40; y si la descarga falló una vez, la pieza queda rota hasta
 *  volver a cargar la página.
 * ==================================================================== */

const meta: Meta = {
  title: "Foundations/Descargas",
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj;

/** The floor plan of a warehouse: what an application would have in a file of its own. */
function Plan({ warehouse }: { warehouse: string }) {
  return (
    <figure className="rounded-card border border-line bg-surface p-4">
      <figcaption className="text-body text-ink">{`Plano de ${warehouse}`}</figcaption>
    </figure>
  );
}

function PlanPlace({ warehouse }: { warehouse: string }) {
  return <Skeleton rows={2} label={`Cargando el plano de ${warehouse}`} />;
}

function Warehouse({ load }: { load: () => Promise<typeof Plan> }) {
  // An application writes it once, at the top of its file; here each story asks from the start.
  const FloorPlan = useMemo(() => lazyComponent(load, PlanPlace), [load]);
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col items-start gap-3">
      <Button onClick={() => setShown(!shown)}>{shown ? "Ocultar" : "Ver el plano"}</Button>
      {shown ? <FloorPlan warehouse="Senkata" /> : null}
    </div>
  );
}

/** How many times the browser painted before `text` was there. */
async function paintsUntil(canvas: ReturnType<typeof within>, text: string): Promise<number> {
  for (let paints = 0; paints < 60; paints += 1) {
    if (canvas.queryByText(text) !== null) return paints;
    await new Promise((painted) => requestAnimationFrame(painted));
  }
  return 60;
}

const arrives = async () => Plan;

export const SeVeEnCuantoLlega: Story = {
  render: () => <Warehouse load={arrives} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Ver el plano" }));
    await expect(await paintsUntil(canvas, "Plano de Senkata")).toBeLessThan(4);

    // Here already, it is drawn with the press that asks for it: no «loading» again.
    await userEvent.click(canvas.getByRole("button", { name: "Ocultar" }));
    await userEvent.click(canvas.getByRole("button", { name: "Ver el plano" }));
    await expect(canvas.getByText("Plano de Senkata")).toBeVisible();
  },
};
