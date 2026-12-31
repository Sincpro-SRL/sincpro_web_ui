import {
  Button,
  CellInline,
  CellStack,
  Dialog,
  lineEdits,
  LineItems,
  NumberInput,
  type PastedLine,
  Picker,
  readNumber,
  Tag,
  TextInput,
  ToastProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { type InvoiceLine, money } from "../../support/erp";
import { PRODUCTS } from "../../support/erp-catalog";
import {
  blankLine,
  DRAFT_LINES,
  LINE_PRODUCTS,
  lineColumns,
  lineEditor,
  lineIsValid,
  lineTotals,
  MANY_LINES,
  PRODUCT_ITEMS,
} from "../../support/erp-lines";

/**
 * Context: the one2many of a record — the lines of an invoice, of a sales order. A count and
 * a search above (the search only when there are enough lines to need one), the lines edited
 * in place or in a popup editor, and the totals apart, on the right. Removing a line does not
 * ask: it happens and the notice offers «Deshacer».
 */
const meta: Meta<typeof LineItems> = {
  title: "3 · Componentes/Datos/Líneas · el detalle de un documento",
  component: LineItems,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Las líneas dentro de un registro (el one2many de Odoo): contarlas, buscarlas, editarlas en el lugar o en un editor emergente, quitarlas con deshacer, y el total abajo a la derecha.",
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof LineItems>;

function Sheet({ children, phone = false }: { children: ReactNode; phone?: boolean }) {
  return (
    <ToastProvider>
      <div className={`min-h-screen bg-ground ${phone ? "p-3" : "p-8"}`}>
        <div
          className={`mx-auto max-w-(--container-sheet) rounded-box border border-line bg-surface ${
            phone ? "p-3" : "p-6"
          }`}
        >
          {children}
        </div>
      </div>
    </ToastProvider>
  );
}

const PHONE = { viewport: { value: "telefono", isRotated: false } };

const CONTEXT = { kind: "factura", label: "Borrador · Distribuidora Andina S.R.L." };

/** The lines a story owns, with every callback wired the way a record wires them. */
function useLines(initial: readonly InvoiceLine[]) {
  const [lines, setLines] = useState<readonly InvoiceLine[]>(initial);
  return { lines, ...lineEdits(setLines, (line) => line.id) };
}

/**
 * **Un borrador.** Tocá una fila para cambiar la cantidad o el descuento ahí mismo; el lápiz
 * («Editar la línea») abre la línea entera en un editor: producto, cantidad, precio y
 * descuento. Con el teclado: Tab hasta el lápiz, Enter, editá, Enter guarda y el foco vuelve
 * a la fila. La papelera quita la línea al instante, y el aviso ofrece deshacer. El agarre al
 * principio de cada línea la cambia de lugar: arrastrándolo, o con Alt + ↑ / ↓.
 */
export const Borrador: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const order = () =>
      [...canvasElement.querySelectorAll("tbody tr[data-row-id]")].map((row) =>
        row.getAttribute("data-row-id"),
      );
    const before = order();
    canvas.getAllByRole("button", { name: "Mover la fila" })[0]!.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(order()).toEqual([before[1], before[0], ...before.slice(2)]);
  },
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns({ pictures: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
          totals={lineTotals(state.lines)}
        />
      </Sheet>
    );
  },
};

/**
 * **Agregar en línea.** «Agregar una línea» está debajo de la grilla y la línea nueva aparece
 * ahí, ya abierta, con el cursor en el producto: se escribe el código, se elige, `Tab` a la
 * cantidad, `Tab` al descuento, y `Tab` otra vez empieza la siguiente — veinte líneas de un
 * pedido en papel sin tocar el mouse. Una línea agregada y dejada en blanco se va sola, y
 * `Escape` la descarta. El lápiz sigue abriendo la línea entera en el editor.
 */
export const EnLinea: Story = {
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns({ productInCell: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          adding="inline"
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
          totals={lineTotals(state.lines)}
        />
      </Sheet>
    );
  },
};

/**
 * **Un pedido en papel, sin tocar el mouse.** Cada línea termina en su precio y `Tab` empieza la
 * siguiente. El número recién escrito queda, como con `Enter` o al tocar afuera: se perdía, porque
 * la fila se cerraba antes de que su campo lo guardara, y la línea quedaba en cero.
 */
export const CargarConElTeclado: Story = {
  render: function Render() {
    const state = useLines([]);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={[
            {
              id: "product",
              header: "producto",
              value: (line) => line.product,
              edit: (line, set) => (
                <TextInput
                  aria-label="Producto"
                  value={line.product}
                  onChange={(product) => set({ ...line, product })}
                />
              ),
            },
            {
              id: "quantity",
              header: "cantidad",
              numeric: true,
              value: (line) => line.quantity,
              edit: (line, set) => (
                <NumberInput
                  aria-label="Cantidad"
                  value={line.quantity}
                  onChange={(quantity) => set({ ...line, quantity: quantity ?? 0 })}
                />
              ),
            },
            {
              id: "unitPrice",
              header: "precio",
              numeric: true,
              value: (line) => line.unitPrice,
              cell: (line) => money(line.unitPrice),
              edit: (line, set) => (
                <NumberInput
                  aria-label="Precio"
                  value={line.unitPrice}
                  onChange={(unitPrice) => set({ ...line, unitPrice: unitPrice ?? 0 })}
                />
              ),
            },
          ]}
          getLineId={(line) => line.id}
          lineLabel={(line) => line.product || "línea nueva"}
          newLine={blankLine}
          adding="inline"
        />
      </Sheet>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const filas = () => [
      ...canvasElement.querySelectorAll<HTMLElement>("tbody tr[data-row-id]"),
    ];
    await step("Tab en el último campo guarda su número y empieza la que sigue", async () => {
      await userEvent.click(canvas.getByRole("button", { name: /Agregar una línea/ }));
      await waitFor(() => expect(canvas.getByLabelText("Producto")).toHaveFocus());
      await userEvent.keyboard("Pan{Tab}{Control>}a{/Control}3{Tab}");
      /* Con la lista todavía vacía la columna sólo tenía el ancho de su título, y el precio se
         escribía sin verse. */
      const precio = canvas.getByLabelText<HTMLInputElement>("Precio");
      await userEvent.keyboard("{Control>}a{/Control}45500,75");
      await expect(precio).toHaveValue("45500,75");
      await expect(precio.scrollWidth).toBeLessThanOrEqual(precio.clientWidth);
      /* Bajo su título, donde va a quedar: escrito a la izquierda, saltaba al terminar. */
      await expect(getComputedStyle(precio).textAlign).toBe("right");
      await userEvent.keyboard("{Control>}a{/Control}7,5{Tab}");
      await waitFor(() => expect(filas()).toHaveLength(2));
      await expect(filas()[0]).toHaveTextContent(money(7.5));
    });
    await step("la siguiente se escribe sin buscarla, y Enter la termina", async () => {
      await waitFor(() => expect(canvas.getByLabelText("Producto")).toHaveFocus());
      await userEvent.keyboard(
        "Leche{Tab}{Control>}a{/Control}4{Tab}{Control>}a{/Control}9,8{Enter}",
      );
      await expect(filas()[1]).toHaveTextContent(money(9.8));
      await expect(filas()[0]).toHaveTextContent(money(7.5));
    });
    await step("Shift+Tab vuelve a la anterior con lo escrito", async () => {
      await userEvent.click(within(filas()[1]!).getAllByText("Leche")[0]!);
      const cantidad = await within(filas()[1]!).findByRole("textbox", { name: "Cantidad" });
      await userEvent.clear(cantidad);
      await userEvent.type(cantidad, "6");
      await userEvent.keyboard("{Shift>}{Tab}{Tab}{/Shift}");
      await waitFor(() => expect(filas()[0]!.contains(document.activeElement)).toBe(true));
      await expect(filas()[1]).toHaveTextContent("6");
    });
  },
};

/**
 * **Un aviso que se va mientras se escribe.** La línea se abre con el cursor en el campo, y no en la
 * marca que lleva al lado. La celda dice qué falta, y que es obligatorio, y deja de decirlo con la
 * primera letra: el campo es el mismo, con el cursor y con lo escrito. Se creaba otro, y las letras
 * que seguían no iban a ningún lado.
 */
export const AvisoMientrasSeEscribe: Story = {
  render: function Render() {
    const state = useLines([]);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={[
            {
              id: "product",
              header: "producto",
              value: (line) => line.product,
              edit: (line, set) => (
                <TextInput
                  aria-label="Producto"
                  value={line.product}
                  onChange={(product) => set({ ...line, product })}
                />
              ),
            },
          ]}
          getLineId={(line) => line.id}
          lineLabel={(line) => line.product || "línea nueva"}
          newLine={blankLine}
          adding="inline"
          cellState={(line, column) =>
            column === "product" && line.product === ""
              ? { required: true, flag: { tone: "bad", label: "Escribí qué se vende" } }
              : null
          }
        />
      </Sheet>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Agregar una línea/ }));
    await waitFor(() => expect(canvas.getByLabelText("Producto")).toHaveFocus());
    const producto = canvas.getByLabelText("Producto");
    const aviso = () => canvas.queryByRole("button", { name: "Escribí qué se vende" });
    await expect(aviso()).toBeVisible();
    await userEvent.keyboard("Café");
    await expect(aviso()).toBeNull();
    await expect(canvas.getByLabelText("Producto")).toBe(producto);
    await expect(producto).toHaveFocus();
    await expect(producto).toHaveValue("Café");
    await userEvent.clear(producto);
    await expect(aviso()).toBeVisible();
    await expect(producto).toHaveFocus();
  },
};

/**
 * **Pegar un pedido que llegó en Excel.** Se copia el rango en la planilla y se pega sobre las
 * líneas: `onPasteLines` recibe cada fila con la línea donde cae —desde la que está en mano
 * hacia abajo, y después líneas nuevas— y lo que dice cada celda, por columna. Leer el texto es
 * de la aplicación: acá el producto se encuentra por su nombre o su código, y lo que no se
 * encuentra se dice en vez de inventarse. Una palabra suelta sigue yendo al control en mano.
 */
export const PegarDesdeExcel: Story = {
  render: function Render() {
    const [lines, setLines] = useState<readonly InvoiceLine[]>(DRAFT_LINES.slice(0, 2));
    const [said, setSaid] = useState("");
    const paste = (pasted: readonly PastedLine<InvoiceLine>[]) => {
      const missing: string[] = [];
      const read = pasted.flatMap(({ kind, line, cells }) => {
        const product = LINE_PRODUCTS.find((one) =>
          [one.name, one.sku].includes(cells["product"] ?? ""),
        );
        if (kind === "refused" || product === undefined) {
          missing.push(cells["product"] ?? "");
          return [];
        }
        const quantity = readNumber(cells["quantity"] ?? "", "es-BO") ?? line.quantity;
        return [{ ...line, product: product.name, unitPrice: product.price, quantity }];
      });
      const written = new Map(read.map((line) => [line.id, line]));
      setLines((all) => [
        ...all.map((line) => written.get(line.id) ?? line),
        ...read.filter((line) => !all.some((one) => one.id === line.id)),
      ]);
      setSaid(missing.length === 0 ? "" : `No se encontró: ${missing.join(", ")}`);
    };
    return (
      <Sheet>
        <LineItems
          lines={lines}
          onChange={(id, next) =>
            setLines((all) => all.map((line) => (line.id === id ? next : line)))
          }
          onAdd={(line) => setLines((all) => [...all, line])}
          columns={lineColumns({ productInCell: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          adding="inline"
          onPasteLines={paste}
          totals={lineTotals(lines)}
        />
        <p role="status" className="mt-3 text-meta text-warn">
          {said}
        </p>
      </Sheet>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const filas = () => [
      ...canvasElement.querySelectorAll<HTMLElement>("tbody tr[data-row-id]"),
    ];
    await expect(filas()).toHaveLength(2);

    /* Sobre la segunda línea: una cambia, dos se agregan, y la que no existe se dice. */
    const [uno, dos, tres] = LINE_PRODUCTS;
    filas()[1]!.focus();
    await userEvent.paste(
      [
        `${uno!.sku}\t1.200`,
        `${dos!.name}\t7`,
        "NO-EXISTE\t3",
        `${tres!.sku}\t2,5`,
        "\t",
      ].join("\n"),
    );
    await waitFor(() => expect(filas()).toHaveLength(4));
    await expect(filas()[0]).toHaveTextContent(DRAFT_LINES[0]!.product);
    await expect(filas()[1]).toHaveTextContent(uno!.name);
    await expect(filas()[1]).toHaveTextContent("1.200");
    await expect(filas()[2]).toHaveTextContent(dos!.name);
    await expect(filas()[3]).toHaveTextContent("2,5");
    await expect(canvas.getByRole("status")).toHaveTextContent("No se encontró: NO-EXISTE");
  },
};

/** Several lines at once, as «Agregar varios…» makes them: one per product chosen. */
function severalOf(products: readonly string[]): InvoiceLine[] {
  return products.map((product) => ({ ...blankLine(), product, unitPrice: 10 }));
}

/**
 * **Agregar varios.** Además de «Agregar una línea», otra forma de agregar (`moreAdds`): elegir
 * varios productos de una vez y que llegue una línea por cada uno. Va en la fila de agregar,
 * al lado de una sección y una nota, más callada que agregar una línea; con el editor, al lado
 * del botón. En una factura publicada no está.
 */
export const AgregarVarios: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rows = () => canvasElement.querySelectorAll("tbody tr[data-row-id]").length;
    const before = rows();
    await userEvent.click(canvas.getByRole("button", { name: "Agregar varios…" }));
    await expect(rows()).toBe(before + 2);
    await expect(canvas.getAllByText("Tornillo 3/8").length).toBeGreaterThan(0);
  },
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    const several = () => {
      for (const line of severalOf(["Tornillo 3/8", "Tuerca 3/8"])) state.onAdd(line);
    };
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns({ productInCell: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          adding="inline"
          moreAdds={[{ label: "Agregar varios…", onAdd: several }]}
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
        />
      </Sheet>
    );
  },
};

/**
 * With the search in use (more than eight lines), what «Agregar varios…» adds is SHOWN: the
 * search is cleared first, as adding a line, a section or a note does — a line added out of sight
 * reads as a press that did nothing.
 */
export const AgregarVariosConLaBusqueda: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("searchbox"), "zzz-nada");
    await userEvent.click(canvas.getByRole("button", { name: "Agregar varios…" }));
    await expect((await canvas.findAllByText("Tornillo 3/8"))[0]).toBeVisible();
  },
  render: function Render() {
    const state = useLines(MANY_LINES);
    const several = () => {
      for (const line of severalOf(["Tornillo 3/8", "Tuerca 3/8"])) state.onAdd(line);
    };
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns({ productInCell: true })}
          getLineId={(l) => l.id}
          newLine={blankLine}
          adding="inline"
          moreAdds={[{ label: "Agregar varios…", onAdd: several }]}
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
        />
      </Sheet>
    );
  },
};

/** The props a story of «Agregar varios» passes, but its mode. */
const severalProps = {
  columns: lineColumns({}),
  getLineId: (l: InvoiceLine) => l.id,
  newLine: blankLine,
  moreAdds: [{ label: "Agregar varios…", onAdd: () => undefined }],
  editor: lineEditor,
  isValid: lineIsValid,
  context: CONTEXT,
};

/** With the dialog, «Agregar varios…» sits beside the add button. */
export const AgregarVariosConElEditor: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Agregar varios…" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Agregar una línea" })).toBeVisible();
  },
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    return (
      <Sheet>
        <LineItems {...state} {...severalProps} adding="editor" />
      </Sheet>
    );
  },
};

/** Published, there is no way to add — «Agregar varios…» neither. */
export const AgregarVariosPublicada: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Agregar varios…" })).toBeNull();
  },
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    return (
      <Sheet>
        <LineItems {...state} {...severalProps} mode="read" />
      </Sheet>
    );
  },
};

/**
 * **Publicada.** La misma factura cuando ya no puede cambiar: sin agregar, sin editar, sin
 * quitar — sólo las líneas y el total.
 */
export const Publicada: Story = {
  render: () => (
    <Sheet>
      <LineItems
        mode="read"
        lines={DRAFT_LINES}
        columns={lineColumns({ pictures: true })}
        getLineId={(l) => l.id}
        totals={lineTotals(DRAFT_LINES)}
      />
    </Sheet>
  ),
};

/**
 * **Una factura nueva.** Todavía no hay líneas: se dice, con la salida al lado. «Agregar una
 * línea» abre el editor con una línea en blanco; «Listo» sin producto marca el campo — recién
 * ahí.
 */
export const Nueva: Story = {
  render: function Render() {
    const state = useLines([]);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns()}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          editor={lineEditor}
          isValid={lineIsValid}
          totals={lineTotals(state.lines)}
        />
      </Sheet>
    );
  },
};

/**
 * **Muchas líneas.** Con más de ocho aparece la búsqueda: escribí «impresora» o un código
 * («HW-») y el contador dice cuántas de todas quedan.
 */
export const MuchasLineas: Story = {
  name: "Muchas líneas",
  render: function Render() {
    const state = useLines(MANY_LINES);
    return (
      <Sheet>
        <LineItems
          {...state}
          columns={lineColumns({ pictures: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
          totals={lineTotals(state.lines)}
        />
      </Sheet>
    );
  },
};

/**
 * **En el teléfono.** El mismo borrador a 390 px. Una tabla de cinco columnas mostraba el
 * producto y escondía el resto detrás de un scroll lateral que nadie descubre — justo el
 * importe, el número que se viene a mirar. Debajo de `--container-handheld` cada línea es una
 * tarjeta: el producto arriba, «3 × Bs. 1.450,00 · desc. 5 %» debajo, callado, y el importe a
 * la derecha, en tinta. Tocá una línea (o `Enter` sobre ella) y se abre el editor, que en el
 * teléfono es una hoja desde abajo; «Quitar la línea» está ahí adentro.
 */
export const EnElTelefono: Story = {
  name: "En el teléfono",
  globals: PHONE,
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    return (
      <Sheet phone>
        <LineItems
          {...state}
          columns={lineColumns({ pictures: true })}
          getLineId={(l) => l.id}
          lineLabel={(l) => l.product || "línea nueva"}
          newLine={blankLine}
          editor={lineEditor}
          isValid={lineIsValid}
          context={CONTEXT}
          totals={lineTotals(state.lines)}
        />
      </Sheet>
    );
  },
};

/**
 * **Publicada, en el teléfono.** Sin editor ni acciones: las tarjetas se leen y no se tocan
 * — no hay parada de tabulador sobre ellas, no hay nada que hacer.
 */
export const PublicadaEnElTelefono: Story = {
  name: "Publicada · en el teléfono",
  globals: PHONE,
  render: () => (
    <Sheet phone>
      <LineItems
        mode="read"
        lines={DRAFT_LINES}
        columns={lineColumns()}
        getLineId={(l) => l.id}
        totals={lineTotals(DRAFT_LINES)}
      />
    </Sheet>
  ),
};

type Renglon = {
  id: string;
  tipo: "line" | "section" | "note";
  texto: string;
  cuenta: string;
  cantidad: number;
  precio: number;
};

const renglon = (
  id: string,
  texto: string,
  cantidad: number,
  precio: number,
  cuenta = "4.1.01 Ventas de equipos",
): Renglon => ({ id, tipo: "line", texto, cuenta, cantidad, precio });
const seccion = (id: string, texto: string): Renglon => ({
  id,
  tipo: "section",
  texto,
  cuenta: "",
  cantidad: 0,
  precio: 0,
});
const nota = (id: string, texto: string): Renglon => ({
  ...seccion(id, texto),
  tipo: "note",
});

const COTIZACION: readonly Renglon[] = [
  seccion("s1", "Equipos"),
  renglon("1", "Impresora térmica de tickets 80 mm", 3, 1450),
  renglon("2", "Lector de código de barras inalámbrico", 3, 780),
  renglon("3", "Cajón de dinero con apertura automática", 3, 690),
  nota("n1", "Los equipos se entregan configurados y con un año de garantía."),
  seccion("s2", "Instalación y capacitación"),
  renglon("4", "Instalación en sucursal (por punto de venta)", 3, 450, "4.1.02 Servicios"),
  renglon("5", "Capacitación presencial (por hora)", 6, 420, "4.1.02 Servicios"),
  seccion("s3", "Soporte"),
  renglon("6", "Soporte mensual (plan estándar)", 12, 1800, "4.1.02 Servicios"),
  nota("n2", "El soporte se factura mes a mes desde la puesta en marcha."),
];

const importe = (r: Renglon) => r.cantidad * r.precio;
const suma = (rs: readonly Renglon[]) => money(rs.reduce((a, r) => a + importe(r), 0));

/**
 * **Con secciones y notas.** Una cotización de cuarenta líneas se lee por partes: «Equipos»,
 * «Instalación», «Soporte». Una SECCIÓN encabeza las líneas de abajo hasta la siguiente y dice
 * cuánto suman; una NOTA es una frase entre líneas. Las dos se escriben en el lugar —«Agregar
 * una sección», «Agregar una nota», abajo de la grilla—, no cuentan como líneas, y al buscar
 * sólo quedan líneas.
 *
 * **Columnas opcionales.** La cuenta contable arranca escondida: el menú «columnas» la
 * muestra, como en las listas. Una línea real tiene diez campos y una pantalla muestra cinco.
 */
export const ConSecciones: Story = {
  render: function Render() {
    const [lines, setLines] = useState<readonly Renglon[]>(COTIZACION);
    const [siguiente, setSiguiente] = useState(100);
    const nuevo = (tipo: Renglon["tipo"]) => () => {
      setSiguiente((n) => n + 1);
      return tipo === "line"
        ? renglon(`r${siguiente}`, "", 1, 0)
        : { ...seccion(`r${siguiente}`, ""), tipo };
    };
    return (
      <Sheet>
        <LineItems<Renglon>
          lines={lines}
          getLineId={(r) => r.id}
          lineLabel={(r) => r.texto || "línea nueva"}
          adding="inline"
          {...lineEdits(setLines, (r) => r.id)}
          newLine={nuevo("line")}
          structure={{
            kind: (r) => r.tipo,
            text: (r) => r.texto,
            withText: (r, texto) => ({ ...r, texto }),
            newSection: nuevo("section"),
            newNote: nuevo("note"),
          }}
          columns={[
            {
              id: "texto",
              header: "Descripción",
              value: (r) => r.texto,
              edit: (r, set) => (
                <TextInput
                  aria-label="Descripción"
                  value={r.texto}
                  onChange={(texto) => set({ ...r, texto })}
                />
              ),
            },
            {
              id: "cuenta",
              header: "Cuenta",
              value: (r) => r.cuenta,
              optional: true,
              defaultHidden: true,
            },
            {
              id: "cantidad",
              header: "Cantidad",
              numeric: true,
              width: 110,
              value: (r) => r.cantidad,
              edit: (r, set) => (
                <NumberInput
                  aria-label="Cantidad"
                  value={r.cantidad}
                  min={0}
                  onChange={(v) => set({ ...r, cantidad: v ?? 0 })}
                />
              ),
            },
            {
              id: "precio",
              header: "Precio unit.",
              numeric: true,
              width: 140,
              value: (r) => r.precio,
              cell: (r) => money(r.precio),
              optional: true,
            },
            {
              id: "importe",
              header: "Importe",
              numeric: true,
              width: 150,
              value: (r) => importe(r),
              cell: (r) => money(importe(r)),
              subtotal: suma,
              stack: "amount",
            },
          ]}
          totals={[
            {
              label: "Total",
              value: suma(lines.filter((r) => r.tipo === "line")),
              total: true,
            },
          ]}
        />
      </Sheet>
    );
  },
};

export const Pedido: Story = {
  tags: ["screen"],
  render: function Render() {
    const [lines, setLines] = useState<Renglon[]>(() => [
      seccion("services", "Servicios"),
      ...PRODUCTS.slice(0, 2).map((p) => renglon(p.id, p.name, 1, p.price, p.description)),
      nota("service-note", "El soporte se factura cada mes."),
      seccion("equipment", "Equipos y suministros"),
      ...PRODUCTS.slice(2, 4).map((p) => renglon(p.id, p.name, 2, p.price, p.description)),
    ]);
    const [catalog, setCatalog] = useState(false);
    const [detail, setDetail] = useState("");
    const next = () => renglon(crypto.randomUUID(), "", 1, 0, "");
    return (
      <Sheet>
        <LineItems<Renglon>
          lines={lines}
          getLineId={(r) => r.id}
          addLabel="Agregar producto"
          newLine={next}
          totals={[
            {
              label: "Total",
              value: suma(lines.filter((row) => row.tipo === "line")),
              total: true,
            },
          ]}
          adding="inline"
          {...lineEdits(setLines, (row) => row.id)}
          structure={{
            kind: (r) => r.tipo,
            text: (r) => r.texto,
            withText: (r, texto) => ({ ...r, texto }),
            newNote: () => ({ ...next(), tipo: "note" }),
            newSection: () => ({ ...next(), tipo: "section" }),
          }}
          moreAdds={[{ label: "Catálogo", onAdd: () => setCatalog(true) }]}
          columns={[
            {
              id: "product",
              header: "Producto",
              value: (r) => r.texto,
              text: (r) => r.texto + " " + r.cuenta,
              cell: (r) => <CellStack primary={r.texto} secondary={r.cuenta} wrap="full" />,
              edit: (r, set) => (
                <div className="flex min-w-0 flex-col gap-1">
                  <Picker
                    aria-label="Producto"
                    items={PRODUCT_ITEMS}
                    value={r.texto}
                    onChange={(name) => {
                      const p = LINE_PRODUCTS.find((p) => p.name === name);
                      set({
                        ...r,
                        texto: name,
                        cuenta: p?.description ?? "",
                        precio: p?.price ?? 0,
                      });
                    }}
                  />
                  <TextInput
                    aria-label="Descripción"
                    value={r.cuenta}
                    onChange={(cuenta) => set({ ...r, cuenta })}
                  />
                </div>
              ),
            },
            {
              id: "qty",
              header: "Cantidad",
              numeric: true,
              value: (r) => r.cantidad,
              cell: (r) => {
                const product = PRODUCTS.find((p) => p.name === r.texto);
                if (!product || !["Equipos", "Insumos"].includes(product.category))
                  return r.cantidad;
                return (
                  <CellInline
                    after={
                      <Button
                        role="ghost"
                        size="sm"
                        aria-label={"Stock · " + product.name}
                        onClick={() =>
                          setDetail(
                            product.sku +
                              " · " +
                              product.stock +
                              " disponibles · " +
                              r.cantidad +
                              " en este pedido",
                          )
                        }
                      >
                        Stock
                      </Button>
                    }
                  >
                    {r.cantidad}
                  </CellInline>
                );
              },
              edit: (r, set) => (
                <NumberInput
                  aria-label="Cantidad"
                  value={r.cantidad}
                  onChange={(n) => set({ ...r, cantidad: n ?? 0 })}
                />
              ),
            },
            {
              id: "tax",
              header: "Impuestos",
              value: () => "IVA · IT",
              cell: () => (
                <span className="inline-flex flex-wrap gap-1">
                  <Tag>IVA 13%</Tag>
                  <Tag>IT 3%</Tag>
                </span>
              ),
            },
            {
              id: "amount",
              header: "Importe",
              width: 150,
              numeric: true,
              value: importe,
              cell: (r) => money(importe(r)),
              subtotal: suma,
            },
          ]}
        />
        {catalog && (
          <Dialog open title="Catálogo de productos" onClose={() => setCatalog(false)}>
            <div className="flex flex-col items-start gap-1">
              {LINE_PRODUCTS.slice(0, 6).map((product) => (
                <Button
                  key={product.sku}
                  role="ghost"
                  onClick={() => {
                    const line = renglon(
                      crypto.randomUUID(),
                      product.name,
                      1,
                      product.price,
                      product.description,
                    );
                    setLines((all) => [...all, line]);
                    setCatalog(false);
                  }}
                >
                  {product.name}
                </Button>
              ))}
            </div>
          </Dialog>
        )}
        <output className="text-meta text-muted">{detail}</output>
      </Sheet>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const subtotal = c.getByText(money(PRODUCTS[0]!.price + PRODUCTS[1]!.price));
    await expect(getComputedStyle(subtotal).whiteSpace).toBe("nowrap");
    await userEvent.click(c.getByRole("button", { name: /Stock · Impresora/ }));
    await expect(c.getByText(/14 disponibles · 2 en este pedido/)).toBeVisible();
    await expect(c.queryByLabelText("Descripción")).toBeNull();
    await expect(c.queryByRole("button", { name: /Stock · Soporte/ })).toBeNull();
    await userEvent.click(c.getByRole("button", { name: "Catálogo" }));
    const dialog = await within(document.body).findByRole("dialog", {
      name: "Catálogo de productos",
    });
    await userEvent.click(
      within(dialog).getByRole("button", { name: LINE_PRODUCTS[4]!.name }),
    );
    await c.findByText(LINE_PRODUCTS[4]!.name);
    await expect(c.getByRole("button", { name: "Agregar una sección" })).toBeVisible();
    await expect(c.getByRole("button", { name: "Agregar una nota" })).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Agregar producto" }));
    const options = await within(document.body).findAllByRole("option");
    await userEvent.click(options[2]!);
    const description = await c.findByLabelText("Descripción");
    await userEvent.clear(description);
    await userEvent.type(description, "Entrega en recepción");
    await userEvent.keyboard("{Enter}");
    await expect(await c.findByText("Entrega en recepción")).toBeVisible();
  },
};

/** **Las líneas de un formulario**: Enter en la ventana de una línea guarda la línea, y no el
 *  documento que la tiene. */
export const DentroDeUnFormulario: Story = {
  name: "Dentro de un formulario",
  tags: ["!screen"],
  render: function Render() {
    const state = useLines(DRAFT_LINES);
    const [guardado, setGuardado] = useState(0);
    return (
      <Sheet>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setGuardado((veces) => veces + 1);
          }}
        >
          <output aria-label="Documento guardado">{guardado}</output>
          <LineItems {...state} {...severalProps} adding="editor" />
        </form>
      </Sheet>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getAllByRole("button", { name: "Editar la línea" })[0]!);
    const ventana = await within(document.body).findByRole("dialog");
    await userEvent.click(within(ventana).getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(ventana).not.toBeInTheDocument());
    await expect(canvas.getByLabelText("Documento guardado")).toHaveTextContent("0");
  },
};
