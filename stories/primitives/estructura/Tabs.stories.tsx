import { Button, type TabItem, Tabs, TabsPanel, TabsScope } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookOpen, FlaskConical, Plus, Receipt, Settings } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

const meta: Meta = {
  title: "2 · Primitivas/Estructura/Pestañas · carpeta y sección",
  parameters: {
    docs: {
      description: {
        component:
          'Dos formas, por uso. **Carpeta** (`look="folder"`, por defecto): la pestaña abierta sobresale del borde — lo de abajo es SU contenido: las caras de un registro. **Sección** (`look="underline"`): una barra bajo la abierta, sobre una línea fina — las secciones de una página (ajustes, las subpantallas de un módulo), con `badge` («Beta»), `group` (una línea separa lo que se configura de lo que se lee) y `end`: la acción de la página, a la derecha.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const CARAS: readonly TabItem[] = [
  { id: "lineas", label: "Líneas", count: 4 },
  { id: "pagos", label: "Pagos", count: 0 },
  { id: "otra", label: "Otra información" },
];

/** **Carpeta: las caras de un registro.** Lo de abajo es el contenido de la pestaña abierta. */
export const Carpeta: Story = {
  render: function Render() {
    const [actual, setActual] = useState("lineas");
    return (
      <TabsScope>
        <Tabs tabs={CARAS} current={actual} onSelect={setActual} />
        <TabsPanel id={actual}>
          <p>{actual}</p>
        </TabsPanel>
      </TabsScope>
    );
  },
};

const SECCIONES: readonly TabItem[] = [
  { id: "ajustes", label: "Ajustes", icon: Settings, group: "configurar" },
  {
    id: "verificar",
    label: "Verificar",
    icon: FlaskConical,
    badge: "Beta",
    group: "configurar",
  },
  { id: "facturacion", label: "Facturación", icon: Receipt, group: "configurar" },
  { id: "aprendizajes", label: "Aprendizajes", icon: BookOpen, group: "leer" },
];

/** **Sección: las partes de una página.** La barra bajo la abierta, «Beta» como una palabra
 *  tranquila, una línea entre lo que se configura y lo que se lee, y la acción de la página a la
 *  derecha, sobre la misma línea. Las flechas recorren las pestañas y saltan el separador. */
export const Seccion: Story = {
  render: function Render() {
    const [actual, setActual] = useState("ajustes");
    return (
      <TabsScope>
        <Tabs
          look="underline"
          label="Secciones de la revisión"
          tabs={SECCIONES}
          current={actual}
          onSelect={setActual}
          end={
            <Button role="primary" icon={Plus}>
              Añadir repositorios
            </Button>
          }
        />
        <TabsPanel id={actual}>
          <p data-testid="pagina">{actual}</p>
        </TabsPanel>
      </TabsScope>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const lista = canvas.getByRole("tablist", { name: "Secciones de la revisión" });
    await expect(within(lista).getAllByRole("tab")).toHaveLength(4);
    // The page's action is beside the strip, not one more tab.
    await expect(within(lista).queryByRole("button", { name: /Añadir/ })).toBeNull();
    await userEvent.click(canvas.getByRole("tab", { name: /Facturación/ }));
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByTestId("pagina").textContent).toBe("aprendizajes");
    await expect(canvas.getByRole("tab", { name: /Verificar/ }).textContent).toContain(
      "Beta",
    );
  },
};
