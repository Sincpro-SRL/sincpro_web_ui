import { CallNext, NowServing } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

/**
 * Context: **ahora se atiende** — la pantalla que se lee desde el otro lado de la sala. El
 * número y el mostrador, nunca un nombre. Llamar al siguiente es el gesto; numerar, priorizar
 * y la voz quedan en la aplicación. La cola de trabajo de N registros es `List.Queue`.
 */
const meta: Meta = {
  title: "3 · Componentes/Mostrador/Ahora atiende · el número y el mostrador",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

/** **El televisor del mostrador.** Un número grande, el puesto, los últimos llamados. */
export const Pantalla: Story = {
  render: function Render() {
    const [current, setCurrent] = useState({ token: "A-012", counter: "Caja 3" });
    const [recent, setRecent] = useState(["A-011", "A-010"]);
    return (
      <NowServing
        current={current}
        recent={recent}
        waiting={4}
        action={
          <CallNext
            onCall={() => {
              setRecent((now) => [current.token, ...now].slice(0, 3));
              setCurrent({ token: "A-013", counter: "Caja 3" });
            }}
          />
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("A-012")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /Llamar al siguiente/ }));
    await expect(canvas.getByText("A-013")).toBeVisible();
  },
};

/** **La misma pieza, leída de lejos.** */
export const Pared: Story = {
  render: () => (
    <NowServing look="wall" current={{ token: "A-012", counter: "Caja 3" }} waiting={2} />
  ),
};
