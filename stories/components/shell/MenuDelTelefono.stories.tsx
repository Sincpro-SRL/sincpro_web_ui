import {
  AppFrame,
  BottomBar,
  NavigationTiles,
  NavigationTree,
  type NavItem,
  type PortalNavSection,
  Sidebar,
  TopBar,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Bell,
  BookOpen,
  CreditCard,
  FileText,
  Home,
  Images,
  Landmark,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * **El menú como una aplicación del teléfono.** Dos formas, según quién entra:
 *
 * - **Cuadritos** (`AppFrame phoneMenu="tiles"`), para un back office con muchos lugares: el
 *   menú ocupa la pantalla y cada módulo se abre ahí mismo, como una carpeta. Es el MISMO
 *   `NavigationTree` del escritorio: se escribe una vez.
 * - **Barra inferior** (`BottomBar`), para un portal: los cuatro lugares a los que se viene,
 *   bajo el pulgar, y el resto en «Menú».
 */
const meta: Meta = {
  title: "3 · Componentes/Shell/Menú del teléfono · cuadritos y barra",
  tags: ["screen"],
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj;

const TELEFONO = { viewport: { value: "telefono", isRotated: false } };

const MODULOS: readonly NavItem[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  {
    id: "cuotas",
    label: "Pagos y cuotas",
    icon: CreditCard,
    children: [
      { id: "cuotas.pagos", label: "Pagos", icon: CreditCard, count: 7 },
      { id: "cuotas.lista", label: "Cuotas", tileIcon: FileText },
    ],
  },
  { id: "socios", label: "Socios", icon: Users },
  { id: "cursos", label: "Cursos", icon: BookOpen, count: 12 },
  { id: "tienda", label: "Tienda", icon: ShoppingBag },
  { id: "galeria", label: "Galería de fotos", icon: Images },
  { id: "ajustes", label: "Ajustes", icon: Settings },
];
const MARCA = { label: "Colegio de Contadores", icon: Landmark };

function BackOffice() {
  const [actual, setActual] = useState("cuotas.pagos");
  return (
    <AppFrame
      phoneMenu="tiles"
      narrowMenu={<TopBar app={MARCA} />}
      sidebar={
        <Sidebar brand={MARCA} user={{ name: "Ana Gutiérrez" }}>
          <NavigationTree items={MODULOS} current={actual} onNavigate={setActual} />
        </Sidebar>
      }
    >
      <p data-testid="pantalla" className="p-4 text-body">
        {actual}
      </p>
    </AppFrame>
  );
}

/** **Cuadritos**: se abre «Pagos y cuotas» como una carpeta y se elige una pantalla. */
export const Cuadritos: Story = {
  name: "Back office · cuadritos",
  globals: TELEFONO,
  render: () => <BackOffice />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Abrir la navegación" }));
    const menu = within(await page.findByRole("dialog", { name: "Navegación" }));
    // It takes the whole screen, and three squares share the width.
    const cuadros = [...document.querySelectorAll("[data-ui='navigation-tiles'] li")];
    const filas = new Set(cuadros.map((uno) => Math.round(uno.getBoundingClientRect().top)));
    await expect(cuadros).toHaveLength(7);
    await expect(filas.size).toBe(3);
    // What waits inside the folded module is on its square.
    await userEvent.click(menu.getByRole("button", { name: /Pagos y cuotas.*7/ }));
    const volver = menu.getByRole("button", { name: "Volver: Pagos y cuotas" });
    await expect(volver).toHaveFocus();
    await expect(menu.queryByRole("link", { name: "Socios" })).toBeNull();
    // A screen the tree writes as a word alone still has its own picture here.
    const cuotas = menu.getByRole("link", { name: "Cuotas" });
    await expect(cuotas.querySelector(".lucide-file-text")).not.toBeNull();
    await userEvent.click(cuotas);
    await waitFor(() =>
      expect(page.queryByRole("dialog", { name: "Navegación" })).toBeNull(),
    );
    await expect(canvas.getByTestId("pantalla").textContent).toBe("cuotas.lista");
  },
};

/** **Los cuadritos solos**, para la página de inicio de una aplicación. */
export const ComoPaginaDeInicio: Story = {
  name: "Los cuadritos como página de inicio",
  render: () => <NavigationTiles items={MODULOS} current="inicio" label="Módulos" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Pagos y cuotas/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Volver: Pagos y cuotas" }));
    await expect(canvas.getByRole("link", { name: "Inicio" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  },
};

const PORTAL: readonly PortalNavSection[] = [
  { items: [{ key: "inicio", label: "Inicio", href: "#inicio", icon: Home }] },
  {
    title: "Mi cuenta",
    items: [
      {
        key: "cuotas",
        label: "Mis cuotas y descuentos",
        short: "Cuotas",
        href: "#cuotas",
        icon: CreditCard,
        count: 2,
      },
      { key: "documentos", label: "Documentos", href: "#documentos", icon: FileText },
      { key: "avisos", label: "Avisos", href: "#avisos", icon: Bell },
    ],
  },
  {
    title: "Comunidad",
    items: [
      { key: "cursos", label: "Cursos", href: "#cursos", icon: BookOpen },
      { key: "socios", label: "Socios", href: "#socios", icon: Users },
    ],
  },
];

/** **Barra inferior de un portal**: cuatro lugares y «Menú», pegada al borde de abajo. */
export const BarraInferior: Story = {
  name: "Portal · barra inferior",
  globals: TELEFONO,
  render: () => (
    <div className="flex min-h-dvh flex-col bg-ground">
      <div className="flex flex-col gap-3 p-4">
        {Array.from({ length: 20 }, (_, i) => (
          <p key={i} className="rounded-box border border-line bg-surface p-4 text-body">
            Cuota {i + 1}
          </p>
        ))}
      </div>
      <BottomBar
        sections={PORTAL}
        shown={["inicio", "cuotas", "cursos", "avisos"]}
        current="cuotas"
        /* Storybook opens links in the parent page (`<base target>`): here, in their own. */
        renderLink={(link) => <a {...link} target="_self" />}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const barra = canvas.getByRole("navigation", { name: "Mi portal" });
    await expect(Math.round(barra.getBoundingClientRect().bottom)).toBe(window.innerHeight);
    await expect(within(barra).getAllByRole("link")).toHaveLength(4);
    // One word under the thumb; its whole name in «Menú».
    await expect(within(barra).getByRole("link", { name: /^Cuotas/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await userEvent.click(within(barra).getByRole("button", { name: "Menú" }));
    const menu = within(await page.findByRole("dialog", { name: "Menú" }));
    await expect(menu.getAllByRole("link")).toHaveLength(6);
    await waitFor(() =>
      expect(menu.getByRole("link", { name: /Mis cuotas y descuentos/ })).toBeVisible(),
    );
    await userEvent.click(menu.getByRole("link", { name: "Socios" }));
    await waitFor(() => expect(page.queryByRole("dialog", { name: "Menú" })).toBeNull());
  },
};
