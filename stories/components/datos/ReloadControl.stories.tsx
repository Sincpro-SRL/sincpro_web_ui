import { Field, Record, ReloadControl, Select } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

const reload = fn();

const meta: Meta<typeof ReloadControl> = {
  title: "3 · Componentes/Datos/Recargar",
  component: ReloadControl,
  parameters: {
    docs: {
      description: {
        component:
          "Volver a leer lo que está en pantalla: a mano, o **cada cierto tiempo** si la persona lo elige. El control dibuja y avisa; no lleva reloj ni lee nada — eso es de quien tiene los datos, que sabe cuándo leer pisaría lo que alguien escribe. Sirve igual en una lista, un registro o un tablero.",
      },
    },
  },
  beforeEach: () => {
    reload.mockClear();
  },
};
export default meta;
type Story = StoryObj<typeof ReloadControl>;

function Chosen({ starting = null }: { starting?: number | null }) {
  const [seconds, setSeconds] = useState<number | null>(starting);
  return <ReloadControl onReload={reload} seconds={seconds} onSecondsChange={setSeconds} />;
}

/** El botón lee ahora; el reloj abre los intervalos. El elegido queda a la vista. */
export const ElegirCadaCuanto: Story = {
  render: () => <Chosen />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Recargar" }));
    await expect(reload).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "Recargar automáticamente" }));
    const page = within(document.body);
    await userEvent.click(await page.findByRole("menuitem", { name: /^30 s/ }));
    await waitFor(() => expect(canvas.getByRole("button", { name: /30 s/ })).toBeVisible());
  },
};

/** Un intervalo que la pantalla trae y no está entre los ofrecidos también se lee en el menú. */
export const ConUnoPropio: Story = {
  render: () => <Chosen starting={45} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /45 s/ }));
    const own = await within(document.body).findByRole("menuitem", { name: /^45 s/ });
    await waitFor(() => expect(own).toBeVisible());
  },
};

/** Mientras alguien escribe no se lee: el botón lo dice y espera. */
export const EnPausa: Story = {
  render: () => (
    <ReloadControl onReload={reload} seconds={30} paused="hay cambios sin guardar" />
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: "En pausa: hay cambios sin guardar",
      }),
    ).toBeDisabled();
    // Who looks reads why, without a tooltip that a disabled button never shows.
    await expect(
      within(canvasElement).getByText("En pausa: hay cambios sin guardar"),
    ).toBeVisible();
  },
};

/** En un registro va junto a la posición, y sigue ahí —en pausa— mientras hay cambios. */
export const EnUnRegistro: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Record identity={{ title: "PV-0041" }}>
      <Record.Rail>
        <Record.Reload onReload={reload} seconds={30} onSecondsChange={() => {}} />
        <Record.Pager index={12} total={80} onPrev={() => {}} onNext={() => {}} />
      </Record.Rail>
      <Record.Paper>Pedido de venta</Record.Paper>
    </Record>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: /30 s/ })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Recargar" }));
    await expect(reload).toHaveBeenCalledOnce();
  },
};

/** Sobre una barra oscura el intervalo toma los colores de la barra. */
export const SobreLaBarraOscura: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Record identity={{ title: "PV-0041" }}>
      <Record.Rail surface="chrome">
        <Record.Crumbs
          crumbs={[{ label: "Ventas", onClick: () => {} }, { label: "PV-0041" }]}
        />
        <Record.Reload
          onReload={reload}
          seconds={30}
          onSecondsChange={() => {}}
          paused="hay cambios sin guardar"
        />
      </Record.Rail>
      <Record.Paper>Pedido de venta</Record.Paper>
    </Record>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const interval = canvas.getByRole("button", { name: /30 s/ });
    const reason = canvas.getByText("En pausa: hay cambios sin guardar");
    await expect(interval.className).toContain("text-chrome-ink");
    await expect(reason.className).toContain("text-chrome-muted");
  },
};

/** Un desplegable vacío pide elegir con las palabras de la tabla de textos, no con las de la
 *  librería de abajo («Seleccionar un artículo»). */
export const UnDesplegableVacio: Story = {
  render: () => (
    <Field label="Expedido en">
      <Select value="" options={[{ value: "LP", label: "La Paz" }]} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("elegí uno…")).toBeVisible();
  },
};
