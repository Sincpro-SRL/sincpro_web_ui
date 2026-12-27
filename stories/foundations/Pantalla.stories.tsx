import {
  BackLink,
  BottomBar,
  Breadcrumb,
  ByScreen,
  NavigationTiles,
  NavigationTree,
  type NavItem,
  PortalNav,
  type PortalNavSection,
  Settlement,
  useScreen,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CreditCard, FileText, Home, Settings, ShoppingBag, Users } from "lucide-react";
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, waitFor, within } from "storybook/test";

/**
 * **Teléfono y escritorio.** Una sola pregunta: *¿cambia la pieza, o solo se acomoda?*
 *
 * - **Cambia la pieza** — la lista lateral del escritorio son cuadritos en el teléfono —: una
 *   condición de React, a la vista, con `useScreen()`. El menú se escribe una vez; lo que cambia
 *   es quién lo dibuja, y puede ser un componente de la aplicación.
 * - **Se acomoda** — lo que iba lado a lado va uno debajo del otro —: nada que escribir. La pieza
 *   lo hace con CSS, y mira su propio espacio: angosta en un panel del escritorio, también.
 *
 * Un servidor no sabe el ancho de la ventana y `useScreen()` le contesta `desktop`. En una página
 * que el servidor escribe —un portal, una tienda— va `ByScreen`: escribe las dos, el CSS muestra
 * una desde el primer dibujo, y cuando React llega queda solo ésa.
 */
const meta: Meta = {
  title: "1 · Fundamentos/Teléfono y escritorio",
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj;

const TELEFONO = { viewport: { value: "telefono", isRotated: false } };

const MENU: readonly NavItem[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "pagos", label: "Pagos", icon: CreditCard, count: 7 },
  { id: "socios", label: "Socios", icon: Users },
  { id: "tienda", label: "Tienda", icon: ShoppingBag },
  { id: "ajustes", label: "Ajustes", icon: Settings },
];

function MenuDeLaAplicacion() {
  const screen = useScreen();
  return screen === "phone" ? (
    <NavigationTiles items={MENU} current="pagos" />
  ) : (
    <NavigationTree items={MENU} current="pagos" />
  );
}

/** **Cambia la pieza**: en el teléfono, cuadritos. */
export const OtraPiezaEnElTelefono: Story = {
  name: "Otra pieza · en el teléfono",
  globals: TELEFONO,
  render: () => <MenuDeLaAplicacion />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-ui='navigation-tiles']")).not.toBeNull();
    await expect(within(canvasElement).queryByRole("treegrid")).toBeNull();
    await expect(within(canvasElement).getAllByText("Pagos")).toHaveLength(1);
  },
};

/** **La misma condición** en el escritorio: la lista lateral. */
export const OtraPiezaEnElEscritorio: Story = {
  name: "Otra pieza · en el escritorio",
  render: () => (
    <div className="max-w-60 p-2">
      <MenuDeLaAplicacion />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("[data-ui='navigation-tiles']")).toBeNull();
    await expect(within(canvasElement).getByText("Pagos")).toBeVisible();
  },
};

/** **Se acomoda**: el mismo `Settlement`, sin ninguna condición, ancho y en un panel angosto. */
export const SeAcomodaSola: Story = {
  name: "La misma pieza · se acomoda sola",
  render: () => {
    const pago = (
      <Settlement
        from={{
          title: "Pago",
          documents: [
            { id: "pago", label: "Pago 1042", detail: "Transferencia", amount: 200 },
          ],
        }}
        to={{
          title: "Cuotas que paga",
          documents: [
            { id: "enero", label: "Enero", amount: 100 },
            { id: "febrero", label: "Febrero", amount: 100 },
          ],
        }}
        current="pago"
      />
    );
    return (
      <div className="flex flex-col gap-6 p-4">
        <section aria-label="Página" className="max-w-4xl">
          {pago}
        </section>
        <section aria-label="Panel" className="max-w-80">
          {pago}
        </section>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const lados = (nombre: string) => {
      const zona = canvas.getByRole("region", { name: nombre });
      const caja = (parte: string) =>
        zona.querySelector(`[data-ui='settlement.${parte}']`)!.getBoundingClientRect();
      return { paga: caja("from"), pagado: caja("to") };
    };
    const pagina = lados("Página");
    await expect(pagina.pagado.left).toBeGreaterThanOrEqual(pagina.paga.right);
    // The window did not change: what is narrow is the panel.
    const panel = lados("Panel");
    await expect(panel.pagado.top).toBeGreaterThanOrEqual(panel.paga.bottom);
  },
};

const LUGARES: readonly PortalNavSection[] = [
  {
    items: [
      { key: "inicio", label: "Inicio", href: "#inicio", icon: Home },
      { key: "cuotas", label: "Cuotas", href: "#cuotas", icon: CreditCard, count: 2 },
      { key: "documentos", label: "Documentos", href: "#documentos", icon: FileText },
    ],
  },
];

function Portal() {
  return (
    <div className="flex min-h-dvh flex-col bg-ground">
      <ByScreen
        phone={<BackLink crumbs={CAMINO} />}
        desktop={<Breadcrumb crumbs={CAMINO} />}
      />
      <ByScreen
        phone={<BottomBar sections={LUGARES} current="cuotas" />}
        desktop={<PortalNav sections={LUGARES} current="cuotas" />}
      />
    </div>
  );
}
const CAMINO = [{ label: "Cuotas", onClick: () => {} }, { label: "Cuota de enero" }];

/** What a person sees of the server's markup, and what stays once React takes over. */
async function delServidor(canvasElement: HTMLElement, queda: string, seVa: string) {
  const caja = canvasElement.querySelector<HTMLElement>("[data-testid='servidor']")!;
  caja.innerHTML = renderToString(<Portal />);
  const uno = (parte: string) => caja.querySelector(`[data-ui='${parte}']`);
  // Both are written, and the classes show one: right from the first paint, before any code.
  await waitFor(() => expect(uno(queda)).toBeVisible());
  await expect(uno(seVa)).not.toBeNull();
  await expect(uno(seVa)).not.toBeVisible();
  const antes = uno(queda);
  const errores: unknown[] = [];
  await act(async () => {
    hydrateRoot(caja, <Portal />, { onRecoverableError: (error) => errores.push(error) });
  });
  // The other one leaves the page, and the one seen is the very same element: nothing jumped.
  await waitFor(() => expect(uno(seVa)).toBeNull());
  await expect(uno(queda)).toBe(antes);
  await expect(errores).toEqual([]);
}

/** **Una página del servidor en el teléfono**: la barra desde el primer dibujo. */
export const DelServidorAlTelefono: Story = {
  name: "Página del servidor · en el teléfono",
  globals: TELEFONO,
  render: () => <div data-testid="servidor" />,
  play: ({ canvasElement }) => delServidor(canvasElement, "bottom-bar", "portal-nav"),
};

/** **La misma página en el escritorio**: el menú del costado. */
export const DelServidorAlEscritorio: Story = {
  name: "Página del servidor · en el escritorio",
  render: () => <div data-testid="servidor" />,
  play: ({ canvasElement }) => delServidor(canvasElement, "portal-nav", "bottom-bar"),
};
