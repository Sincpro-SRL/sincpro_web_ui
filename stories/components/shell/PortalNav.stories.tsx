import { PortalNav } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Bell, CreditCard, FileText, Home, Users } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";

/**
 * Context: **el menú de un portal**, DENTRO de la página de un sitio: la persona arriba,
 * secciones con su título, ítems con ícono y contador, el actual marcado, enlaces reales
 * (`href`, para un sitio renderizado en el servidor) y, en el teléfono, plegado en un botón.
 * `Sidebar` es el armazón entero de un back office; `NavigationTree`, un árbol de módulos.
 */
const meta: Meta = {
  title: "3 · Componentes/Shell/Menú del portal",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

const SECTIONS = [
  {
    items: [{ key: "inicio", label: "Inicio", href: "#inicio", icon: Home }],
  },
  {
    title: "Mi cuenta",
    items: [
      { key: "cuotas", label: "Mis cuotas", href: "#cuotas", icon: CreditCard, count: 2 },
      { key: "documentos", label: "Documentos", href: "#documentos", icon: FileText },
      { key: "avisos", label: "Avisos", href: "#avisos", icon: Bell, count: 0 },
    ],
  },
  {
    title: "Comunidad",
    items: [{ key: "socios", label: "Socios", href: "#socios", icon: Users }],
  },
];

/** **El portal del socio**: la persona, las secciones, «Mis cuotas» marcada y con su «2». */
export const DelSocio: Story = {
  name: "Del socio",
  render: () => (
    <div className="max-w-64">
      <PortalNav
        sections={SECTIONS}
        current="cuotas"
        person={{ name: "Lucía Rojas", detail: "Socia 0412" }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole("navigation", { name: "Mi portal" });
    await expect(within(nav).getByRole("link", { name: /Mis cuotas/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(within(nav).getByRole("link", { name: /Documentos/ })).toHaveAttribute(
      "href",
      "#documentos",
    );
  },
};

/** **En el teléfono**: un botón que dice dónde está la persona y despliega el menú. */
export const Telefono: Story = {
  name: "En el teléfono",
  globals: { viewport: { value: "telefono", isRotated: false } },
  render: DelSocio.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole("button", { name: "Mis cuotas" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  },
};
