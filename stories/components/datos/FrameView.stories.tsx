import { type FrameColumn, frameFromRows, FrameView, Pagination } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { PRICE_LIST } from "../../support/erp-lists";

/* The columns of the supplier's file: the app read them, the design system only draws
   them. `código` is an identifier, `stock` and `costo` are numbers. */
const COLUMNS: FrameColumn[] = [
  { id: "codigo", header: "código", type: "identificador" },
  { id: "producto", header: "producto", type: "texto" },
  { id: "almacen", header: "almacén", type: "categoría" },
  { id: "stock", header: "stock", type: "entero", numeric: true },
  { id: "costo", header: "costo (Bs.)", type: "decimal", numeric: true },
];

const FRAME = frameFromRows(COLUMNS, PRICE_LIST);

const meta: Meta<typeof FrameView> = {
  title: "3 · Componentes/Datos/Marco · las celdas",
  component: FrameView,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Las celdas de un payload, no N registros ni UN registro. **Tabla y gráfico son dos presentaciones del mismo rectángulo** — esconder una columna o graficar otra no cambia de arquetipo. El sistema de diseño no sabe qué es una lista de precios: la app mapea lo que importó a un `Frame`.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof FrameView>;

/**
 * El vistazo de la lista de precios que mandó un proveedor, recién importada:
 * filas × columnas, con el recuento abajo. Un costo que no vino es un faltante y
 * un almacén en blanco es una celda vacía — no son lo mismo.
 * Cambiá a gráfico: es la misma vista gráfica que la de una lista.
 */
export const Tabla: Story = {
  render: () => (
    <div className="bg-ground p-8">
      <FrameView
        frame={FRAME}
        identity={{ title: "lista de precios · Ferretería El Progreso" }}
        pagination={
          <Pagination
            from={1}
            to={PRICE_LIST.length}
            total={412}
            pageSize={PRICE_LIST.length}
          />
        }
        caption={
          <span className="text-meta text-muted tabular-nums">
            {PRICE_LIST.length} de 412 productos
          </span>
        }
      />
    </div>
  ),
};

/**
 * La misma matriz, leída como GRÁFICO: la vista gráfica de una lista, sobre las filas del
 * archivo. Las columnas de texto parten (el eje arranca en la que agrupa —`almacén`—, no
 * en un identificador que daría una barra por fila) y las numéricas se miden: suma o
 * promedio de `costo`, o la cantidad de filas. Un costo que no vino es un agujero, no un 0.
 */
export const Grafico: Story = {
  render: () => (
    <div className="bg-ground p-8">
      <FrameView
        frame={FRAME}
        identity={{ title: "lista de precios · Ferretería El Progreso" }}
        present="chart"
        chartColumn="costo"
      />
    </div>
  ),
};

/**
 * **Las columnas las guarda la aplicación.** Con `onVisibleColumnIdsChange`, qué se ve es de
 * quien arma la pantalla: el marco muestra lo que le dan y avisa lo que la persona cambió.
 */
export const ColumnasDeLaAplicacion: Story = {
  render: function Render() {
    const [visibles, setVisibles] = useState<readonly string[]>(["codigo", "producto"]);
    return (
      <div className="bg-ground p-8">
        <FrameView
          frame={FRAME}
          identity={{ title: "lista de precios · Ferretería El Progreso" }}
          visibleColumnIds={visibles}
          onVisibleColumnIdsChange={setVisibles}
        />
        <output className="text-meta text-muted">{visibles.join(" · ")}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("producto")).toBeVisible();
    await expect(canvas.queryByText("almacén")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: /columnas/ }));
    await userEvent.click(
      await within(document.body).findByRole("menuitem", { name: /almacén/ }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(canvas.getByText("codigo · producto · almacen")).toBeVisible(),
    );
    await expect(canvas.getByText("almacén")).toBeVisible();
  },
};
