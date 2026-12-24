import {
  Button,
  type DataColumn,
  DataTable,
  Dialog,
  Field,
  Popover,
  printElement,
  Receipt,
  Select,
  Tag,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { onPaper } from "../support/paper";

/**
 * Un ERP imprime todos los días: la nota de entrega, la hoja de conteo, la lista para la
 * reunión. Una pantalla está hecha de cajas que se desplazan, y así salía: de cinco mil filas,
 * treinta y cuatro, y ciento ochenta hojas en blanco.
 *
 * Con la hoja de estilos del sistema alcanza **Ctrl+P**:
 *
 * - lo que se aprieta no se imprime, y lo que se desplaza se abre;
 * - la tabla repite sus columnas en cada hoja, no parte una fila y dice su total una vez;
 * - un texto cortado con «…» sale entero, y el papel es blanco también con el tema oscuro.
 *
 * `printElement(nodo, { title })` imprime **una sola cosa** de la pantalla, y el título es el
 * nombre del archivo al guardarla en PDF. `data-print="none"` deja fuera lo propio de una
 * aplicación y `data-print="keep"` conserva lo que el sistema quitaría. `usePrinting()` es para
 * una pieza que dibuja solo lo que se ve, y `usePrintTarget(ref, { enabled })` para una que tapa al resto: con
 * un diálogo abierto, Ctrl+P imprime el diálogo.
 */
const meta = {
  title: "1 · Fundamentos/En papel",
  parameters: { layout: "padded" },
} satisfies Meta;
export default meta;
type Story = StoryObj;

type Item = { id: string; code: string; name: string; place: string; counted: number };

const ITEMS: Item[] = Array.from({ length: 400 }, (_, at) => ({
  id: String(at),
  code: `ART-${String(at + 1).padStart(4, "0")}`,
  name: ["Cemento gris 50 kg", "Fierro corrugado 12 mm", "Látex blanco 18 l"][at % 3]!,
  place: `Pasillo ${"ABCD"[at % 4]}`,
  counted: (at * 7) % 90,
}));

const COLUMNS: DataColumn<Item>[] = [
  { id: "code", header: "Código", value: (one) => one.code },
  { id: "name", header: "Artículo", value: (one) => one.name },
  { id: "place", header: "Lugar", value: (one) => one.place },
  {
    id: "counted",
    header: "Contado",
    numeric: true,
    value: (one) => one.counted,
    aggregate: "sum",
    cell: (one) => String(one.counted),
  },
];

/** **Cuatrocientas filas en una caja de 24 rem.** En la pantalla se dibujan las que se ven; en el
 *  papel, todas, con los botones fuera. */
export const UnaListaLarga: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-title font-semibold">Conteo de almacén</h2>
        <span className="flex gap-2">
          <Button>Exportar</Button>
          <Button data-print="keep">Depósito Central</Button>
        </span>
      </div>
      <DataTable
        data={ITEMS}
        columns={COLUMNS}
        getRowId={(one) => one.id}
        height={384}
        totals
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const drawn = () => canvasElement.querySelectorAll("tbody tr:not([aria-hidden])").length;
    await waitFor(() => expect(drawn()).toBeGreaterThan(5));
    await expect(drawn()).toBeLessThan(200);
    const table = canvas.getByRole("table");
    const box = table.parentElement!;

    await onPaper(async (styled) => {
      await expect(drawn()).toBe(400);
      if (!styled) return;
      await expect(box.clientHeight).toBeGreaterThanOrEqual(table.clientHeight);
      await expect(canvas.getByText("Exportar")).not.toBeVisible();
      await expect(canvas.getByText("Depósito Central")).toBeVisible();
      /* Un botón en la cabecera impedía que Chrome la repitiera en cada hoja. */
      const header = canvas.getByRole("columnheader", { name: /Código/ });
      await expect(getComputedStyle(header.querySelector("button")!).display).toBe(
        "contents",
      );
    });

    /* Y la pantalla vuelve a ser la que era. */
    await waitFor(() => expect(drawn()).toBeLessThan(200));
    await expect(canvas.getByText("Exportar")).toBeVisible();
  },
};

/** **Una sola cosa de la pantalla.** El ticket está en un diálogo, sobre una lista: sale el ticket,
 *  con su número como nombre del archivo, y ni el diálogo ni lo de atrás. */
export const SoloElTicket: Story = {
  render: function Render() {
    const [open, setOpen] = useState(false);
    const ticket = useRef<HTMLDivElement>(null);
    return (
      <div className="flex flex-col gap-3">
        <h2 className="text-title font-semibold">Pedidos del día</h2>
        <Field label="Caja">
          <Select value="1" options={[{ value: "1", label: "Caja 1" }]} onChange={() => {}} />
        </Field>
        <div>
          <Button onClick={() => setOpen(true)}>Ver el ticket 0042</Button>
        </div>
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title="Ticket 0042"
          footer={
            <Button
              role="primary"
              onClick={() => printElement(ticket.current!, { title: "Ticket 0042" })}
            >
              Imprimir
            </Button>
          }
        >
          <div ref={ticket}>
            <Receipt
              issuer="Ferretería El Progreso"
              document="NOTA DE VENTA 0042"
              lines={[
                { quantity: "2", name: "Cemento gris 50 kg", amount: "Bs. 104,00" },
                { quantity: "6", name: "Fierro corrugado 12 mm", amount: "Bs. 390,00" },
              ]}
              totals={[{ label: "Total", value: "Bs. 494,00", total: true }]}
            />
          </div>
        </Dialog>
        <Tag tone="good">Caja abierta</Tag>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const title = document.title;
    const print = window.print;
    let asked = 0;
    window.print = () => {
      asked += 1;
    };
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Ver el ticket 0042" }));
      await body.findByRole("button", { name: "Imprimir" });

      /* Ctrl+P con el diálogo abierto: sale lo que el diálogo dice, sin lo de atrás. */
      await onPaper(async (styled) => {
        if (!styled) return;
        await waitFor(() =>
          expect(body.getByRole("heading", { name: "Ticket 0042" })).toBeVisible(),
        );
        await expect(body.getByText("Pedidos del día")).not.toBeVisible();
      });
      await expect(document.querySelector("[data-print='only']")).toBeNull();

      await userEvent.click(await body.findByRole("button", { name: "Imprimir" }));
      await expect(asked).toBe(1);
      await expect(document.title).toBe("Ticket 0042");

      await onPaper(async (styled) => {
        if (!styled) return;
        const ticket = body.getByText("NOTA DE VENTA 0042");
        await expect(ticket).toBeVisible();
        await expect(body.queryByRole("heading", { name: "Ticket 0042" })).toBeNull();
        await expect(body.getByText("Imprimir")).not.toBeVisible();
        await expect(body.getByText("Pedidos del día")).not.toBeVisible();
        /* Arriba de la hoja, no donde lo centraba el diálogo. */
        const { top } = ticket.closest("article")!.getBoundingClientRect();
        await expect(top + window.scrollY).toBe(
          Number.parseFloat(getComputedStyle(document.body).paddingTop),
        );
      });

      await expect(document.title).toBe(title);
      await expect(
        document.querySelector("[data-print='only'], [data-print='path']"),
      ).toBeNull();
      await expect(body.getByRole("button", { name: "Imprimir" })).toBeVisible();
    } finally {
      window.print = print;
    }
  },
};

/** **Desde un menú que flota**, y en un teléfono que no avisa que terminó: sale lo del menú, y al
 *  volver a tocar la pantalla el título de la página es el de antes. */
export const DesdeUnPopover: Story = {
  render: function Render() {
    const etiqueta = useRef<HTMLDivElement>(null);
    const abre = useRef<HTMLButtonElement>(null);
    const [abierto, setAbierto] = useState(false);
    return (
      <div className="flex flex-col items-start gap-3">
        <h2 className="text-title font-semibold">Bultos de hoy</h2>
        <Button ref={abre} onClick={() => setAbierto(true)}>
          Bulto 7
        </Button>
        <Popover
          aria-label="Etiqueta"
          triggerRef={abre}
          isOpen={abierto}
          onOpenChange={setAbierto}
        >
          <div ref={etiqueta} className="p-3">
            Bulto 7 de 12 · Pasillo C
          </div>
          <Button onClick={() => printElement(etiqueta.current!, { title: "Bulto 7" })}>
            Imprimir etiqueta
          </Button>
        </Popover>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const title = document.title;
    const print = window.print;
    window.print = () => {};
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Bulto 7" }));
      await userEvent.click(await body.findByRole("button", { name: "Imprimir etiqueta" }));
      await expect(document.title).toBe("Bulto 7");
      await onPaper(async (styled) => {
        if (!styled) return;
        await expect(body.getByText(/Bulto 7 de 12/)).toBeVisible();
        await expect(body.getByText("Bultos de hoy")).not.toBeVisible();
      });
      await expect(document.title).toBe(title);

      /* Nobody says it ended: the next touch does. */
      await userEvent.click(body.getByRole("button", { name: "Imprimir etiqueta" }));
      await expect(document.title).toBe("Bulto 7");
      await userEvent.click(body.getByText(/Bulto 7 de 12/));
      await expect(document.title).toBe(title);
      await expect(document.querySelector("[data-print='only']")).toBeNull();

      /* Nor does one that could not open leave the page marked. */
      window.print = () => {
        throw new Error("sin impresora");
      };
      expect(() => printElement(canvas.getByText("Bultos de hoy"))).toThrow("sin impresora");
      await expect(document.querySelector("[data-print]")).toBeNull();
    } finally {
      window.print = print;
    }
  },
};
