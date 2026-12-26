import {
  Calendar,
  DateField,
  DatePicker,
  DateRangePicker,
  type DateRangeValue,
  DateTimePicker,
  daysOfMonths,
  Field,
  FormModeProvider,
  MonthPicker,
  MonthRangePicker,
  type MonthRangeValue,
  TimeField,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

/**
 * Context: **las fechas de un ERP.** El valor es un ISO —`"2026-10-30"`—, lo que manda
 * cualquier backend; el campo se escribe por segmentos en el orden del idioma (día/mes/año en
 * `es-BO`) y una fecha imposible no se puede escribir. Teclado y lector de pantalla los
 * resuelve React Aria: flechas para cambiar un segmento, Alt+↓ para abrir el calendario.
 */
const meta: Meta = {
  title: "2 · Primitivas/Campos/Fechas",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "`DateField`, `DatePicker`, `DateRangePicker`, `TimeField`, `DateTimePicker` y `Calendar`, sobre React Aria. Escritos directo dentro de `Field`, toman del campo su rótulo, la ayuda y el error. El mes y el año del encabezado del calendario son listas: a una fecha de hace años se llega en dos clics.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function Box({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-w-xl flex-col gap-4 rounded-box border border-line bg-surface p-4">
      {children}
    </div>
  );
}

/** **En un formulario.** Los tres controles dentro de `Field`, sin cableado. */
export const EnUnFormulario: Story = {
  render: function Render() {
    const [emision, setEmision] = useState<string | null>("2026-10-30");
    const [vence, setVence] = useState<string | null>(null);
    const [vigencia, setVigencia] = useState<DateRangeValue | null>({
      start: "2026-11-01",
      end: "2027-10-31",
    });
    return (
      <Box>
        <Field label="Fecha de emisión" required>
          <DatePicker value={emision} onChange={setEmision} />
        </Field>
        <Field
          label="Vence"
          hint="No puede ser antes de la emisión."
          error={
            vence !== null && emision !== null && vence < emision
              ? "Tiene que ser después de la emisión."
              : undefined
          }
        >
          <DatePicker value={vence} onChange={setVence} min={emision ?? undefined} />
        </Field>
        <Field label="Vigencia del contrato">
          <DateRangePicker value={vigencia} onChange={setVigencia} />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify({ emision, vence, vigencia })}
        </p>
      </Box>
    );
  },
};

/** **Sólo por segmentos.** Para una fecha que se sabe de memoria — nadie busca su fecha de
 *  nacimiento en un calendario. */
export const SoloSegmentos: Story = {
  render: function Render() {
    const [nacimiento, setNacimiento] = useState<string | null>(null);
    return (
      <Box>
        <Field label="Fecha de nacimiento">
          <DateField value={nacimiento} onChange={setNacimiento} max="2026-10-30" />
        </Field>
      </Box>
    );
  },
};

/** **Saltando de año.** Una fecha de nacimiento o un contrato de 2019 no se buscan a fuerza de
 *  «mes anterior»: el mes y el año del encabezado del calendario son listas. Abrí la del año
 *  y escribí «1987» — salta ahí. Con `max` en hoy, la lista termina hoy. */
export const SaltandoDeAnio: Story = {
  render: function Render() {
    const [nacimiento, setNacimiento] = useState<string | null>("1987-04-12");
    const [firma, setFirma] = useState<string | null>(null);
    return (
      <Box>
        <Field label="Fecha de nacimiento" hint="Abrí el calendario: el año es una lista.">
          <DatePicker value={nacimiento} onChange={setNacimiento} max="2026-10-30" />
        </Field>
        <Field label="Firma del contrato">
          <DatePicker value={firma} onChange={setFirma} />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify({ nacimiento, firma })}
        </p>
      </Box>
    );
  },
};

/** **La hora de una cita.** `TimeField` guarda `"HH:MM"` en 24 h, lo que guarda una columna de
 *  hora; lo que se VE sigue al idioma de la copia. CLDR escribe `es-BO` en 12 h («p. m.»): una
 *  empresa que trabaja en 24 h pasa `hourCycle={24}` y el valor no cambia. */
export const HoraDeUnaCita: Story = {
  render: function Render() {
    const [cita, setCita] = useState<string | null>("09:30");
    const [apertura, setApertura] = useState<string | null>("08:00");
    return (
      <Box>
        <Field label="Hora de la cita" hint="Entre las 08:00 y las 18:00.">
          <TimeField value={cita} onChange={setCita} min="08:00" max="18:00" />
        </Field>
        <Field label="Apertura del turno" hint="En 24 h, como se lee en planta.">
          <TimeField value={apertura} onChange={setApertura} hourCycle={24} />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify({ cita, apertura })}
        </p>
      </Box>
    );
  },
};

/** **Una entrega programada.** El día y la hora en un solo campo: el día se escribe o se elige en
 *  el calendario, la hora se escribe después. El valor es LOCAL y sin zona —
 *  `"2026-11-04T14:00"`—: «el 4 a las dos» es la hora del almacén, no un instante. */
export const EntregaProgramada: Story = {
  render: function Render() {
    const [entrega, setEntrega] = useState<string | null>("2026-11-04T14:00");
    return (
      <Box>
        <Field label="Entrega programada" hint="No antes de mañana a primera hora.">
          <DateTimePicker
            value={entrega}
            onChange={setEntrega}
            min="2026-10-31T08:00"
            hourCycle={24}
          />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify({ entrega })}
        </p>
      </Box>
    );
  },
};

/** **Una fecha en una tecla.** Casi todas son de hoy o de cerca, y un asiento de cierre es del
 *  último del mes. `+` y `-` mueven el día; `h` es hoy, `i` el primero del mes y `f` el último
 *  (en inglés `t`, `m` y `h`: son de la tabla de textos). Escribiendo `24-12-2026` el guion solo
 *  separa. */
export const UnaFechaEnUnaTecla: Story = {
  render: function Render() {
    const [fecha, setFecha] = useState<string | null>("2026-12-30");
    const [entrega, setEntrega] = useState<string | null>("2026-11-04T14:00");
    const [cierre, setCierre] = useState<string | null>(null);
    return (
      <Box>
        <Field label="Fecha de la factura">
          <DatePicker value={fecha} onChange={setFecha} today="2026-12-22" max="2027-01-31" />
        </Field>
        <Field label="Entrega">
          <DateTimePicker value={entrega} onChange={setEntrega} hourCycle={24} />
        </Field>
        <Field label="Cierre">
          <DateField value={cierre} onChange={setCierre} />
        </Field>
        <output data-testid="fechas" className="text-micro text-muted tabular-nums">
          {JSON.stringify({ fecha, entrega, cierre })}
        </output>
      </Box>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const fechas = () => JSON.parse(canvas.getByTestId("fechas").textContent);
    const enElDia = (campo: string) =>
      within(canvas.getByRole("group", { name: campo }))
        .getAllByRole("spinbutton")[0]!
        .focus();
    await step("más, menos, hoy y las puntas del mes", async () => {
      await enElDia("Fecha de la factura");
      await userEvent.keyboard("+++");
      await expect(fechas().fecha).toBe("2027-01-02");
      await userEvent.keyboard("-");
      await expect(fechas().fecha).toBe("2027-01-01");
      await userEvent.keyboard("f");
      await expect(fechas().fecha).toBe("2027-01-31");
      // Después del máximo no hay día.
      await userEvent.keyboard("+");
      await expect(fechas().fecha).toBe("2027-01-31");
      await userEvent.keyboard("h");
      await expect(fechas().fecha).toBe("2026-12-22");
      await userEvent.keyboard("i");
      await expect(fechas().fecha).toBe("2026-12-01");
    });
    await step("escrita con guiones, el guion separa", async () => {
      await userEvent.keyboard("15-08-2026");
      await expect(fechas().fecha).toBe("2026-08-15");
    });
    await step("al volver a entrar, el guion vuelve a mover el día", async () => {
      await enElDia("Entrega");
      await enElDia("Fecha de la factura");
      await userEvent.keyboard("-");
      await expect(fechas().fecha).toBe("2026-08-14");
    });
    await step("con hora, se mueve el día y la hora queda", async () => {
      await enElDia("Entrega");
      await userEvent.keyboard("f");
      await expect(fechas().entrega).toBe("2026-11-30T14:00");
    });
    await step("vacía, empieza de hoy", async () => {
      await enElDia("Cierre");
      await userEvent.keyboard("f");
      await expect(fechas().cierre).toMatch(/-(28|29|30|31)$/);
    });
  },
};

/** **En modo lectura.** En un registro que se está mirando, la fecha es un dato y no un
 *  control: se dibuja como texto, en el formato del idioma. */
export const Lectura: Story = {
  render: () => (
    <Box>
      <FormModeProvider value="read">
        <Field label="Fecha de emisión">
          <DatePicker value="2026-10-30" />
        </Field>
        <Field label="Vigencia del contrato">
          <DateRangePicker value={{ start: "2026-11-01", end: "2027-10-31" }} />
        </Field>
        <Field label="Hora de la cita">
          <TimeField value="09:30" />
        </Field>
        <Field label="Entrega programada">
          <DateTimePicker value="2026-11-04T14:00" />
        </Field>
      </FormModeProvider>
    </Box>
  ),
};

/** **El calendario suelto.** Para una agenda, un panel de filtros, un tablero. */
export const CalendarioSuelto: Story = {
  render: () => (
    <div className="w-fit rounded-box border border-line bg-surface p-3">
      <Calendar aria-label="Agenda" />
    </div>
  ),
};

/**
 * **El hoy de la empresa.** `today` dice qué día es para el negocio: el calendario lo marca y
 * abre ahí. Sin `today`, el día del navegador — que es otro cuando la empresa está en otra zona
 * o ya pasó la medianoche en otro lado.
 */
export const ElHoyEsElDeLaEmpresa: Story = {
  render: () => (
    <div className="w-fit rounded-box border border-line bg-surface p-3">
      <Calendar aria-label="Agenda" today="2026-03-12" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const grid = await within(canvasElement).findByRole("grid");
    await expect(within(grid).getByText("12").className).toMatch(/underline/);
    await expect(within(grid).getByText("13").className).not.toMatch(/underline/);
  },
};

/**
 * **Una fecha guardada abre en su mes.** Con `today`, el calendario de un `DatePicker` vacío abre
 * en el hoy de la empresa; con un valor, en el mes de ese valor — nunca lo esconde detrás de hoy.
 */
export const UnaFechaGuardadaAbreEnSuMes: Story = {
  render: () => (
    <Box>
      <DatePicker aria-label="Vencimiento" value="2019-03-15" today="2026-11-06" />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button"));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog");
    // The month on screen is the value's: the grid is named after it (React Aria), and the
    // hidden list of years holds both 2019 and 2026 — never ask the text alone.
    await waitFor(() =>
      expect(within(dialog).getByRole("grid")).toHaveAccessibleName(/2019/),
    );
    await expect(within(dialog).getByRole("grid")).not.toHaveAccessibleName(/2026/);
  },
};

/**
 * **Cuando el día no dice nada: el mes.** Un período contable, una planilla de sueldos, los meses
 * que un informe compara. Con el selector de fecha cada pantalla decidía si «octubre» era el 1 o
 * el 31. El valor es `YYYY-MM`, y `daysOfMonths` da el primer y el último día a quien consulta
 * por fecha.
 *
 * Cada fila de la grilla ES un trimestre: «T3» toma los tres meses y el año toma los doce. Otro
 * tramo son dos clics, y el primero ya es una respuesta —ese mes solo—. Con el teclado: flechas,
 * «oct» salta a octubre, Re Pág y Av Pág cambian el año.
 */
export const MesesYPeriodos: Story = {
  render: function Render() {
    const [periodo, setPeriodo] = useState<string | null>(null);
    const [meses, setMeses] = useState<MonthRangeValue | null>({
      start: "2026-01",
      end: "2026-03",
    });
    const dias = meses === null ? null : daysOfMonths(meses);
    return (
      <Box>
        <Field label="Período a cerrar" hint="Hasta el mes pasado.">
          <MonthPicker value={periodo} onChange={setPeriodo} today="2026-10" max="2026-09" />
        </Field>
        <Field label="Meses del informe">
          <MonthRangePicker value={meses} onChange={setMeses} today="2026-10" />
        </Field>
        <output className="text-meta text-muted tabular-nums">
          {dias === null ? "" : `del ${dias.start} al ${dias.end}`}
        </output>
        <Field label="Guardado como fecha">
          <MonthPicker value="2026-08-01" onChange={() => {}} today="2026-10" />
        </Field>
        <FormModeProvider value="read">
          <Field label="En lectura">
            <MonthRangePicker value={meses} />
          </Field>
        </FormModeProvider>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);
    const cerrado = () => waitFor(() => expect(body.queryByRole("dialog")).toBeNull());

    /* Un período que el servidor guarda como fecha entera es su mes. */
    await expect(
      canvas.getByRole("button", { name: "Guardado como fecha agosto de 2026" }),
    ).toBeVisible();

    /* Un mes: abre donde estamos, y el que todavía no se puede cerrar no se elige. */
    await userEvent.click(
      canvas.getByRole("button", { name: "Período a cerrar Elegir el mes" }),
    );
    const octubre = await body.findByRole("option", { name: "oct 2026, el mes en curso" });
    await expect(octubre).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(body.getByRole("option", { name: "ago 2026" }));
    await cerrado();
    const periodo = canvas.getByRole("button", { name: "Período a cerrar agosto de 2026" });
    await expect(periodo).toHaveFocus();

    /* Con el teclado: el año atrás y un mes a la derecha, sin perder el lugar. */
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(body.getByRole("option", { name: "ago 2026" })).toHaveFocus());
    await userEvent.keyboard("{PageUp}");
    await waitFor(() => expect(body.getByRole("option", { name: "ago 2025" })).toHaveFocus());
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await cerrado();
    await expect(
      canvas.getByRole("button", { name: "Período a cerrar septiembre de 2025" }),
    ).toBeVisible();

    /* Un tramo: el trimestre en un clic. */
    const informe = () => canvas.getByRole("button", { name: /^Meses del informe / });
    await userEvent.click(informe());
    await userEvent.click(await body.findByRole("button", { name: "T3 de 2026" }));
    await cerrado();
    await expect(canvas.getByText("del 2026-07-01 al 2026-09-30")).toBeVisible();

    /* Dos clics, en cualquier orden; a la mitad ya vale por un mes. */
    await userEvent.click(informe());
    await userEvent.click(await body.findByRole("option", { name: "may 2026" }));
    await expect(canvas.getByText("del 2026-05-01 al 2026-05-31")).toBeVisible();
    await userEvent.click(body.getByRole("option", { name: "feb 2026" }));
    await cerrado();
    await expect(canvas.getByText("del 2026-02-01 al 2026-05-31")).toBeVisible();

    /* Escape cierra y no borra lo elegido. */
    await userEvent.click(informe());
    await body.findByRole("option", { name: "may 2026" });
    await userEvent.keyboard("{Escape}");
    await cerrado();
    await expect(canvas.getByText("del 2026-02-01 al 2026-05-31")).toBeVisible();
  },
};

const alCambiar = fn();

/** **La grilla abierta**: el tramo elegido, el mes en curso y los que no se pueden elegir. */
export const GrillaDeMeses: Story = {
  render: () => (
    <div className="h-96 max-w-xs">
      <MonthRangePicker
        aria-label="Meses"
        /* Como los guarda un servidor que no tiene meses: el primer día de cada uno. */
        value={{ start: "2026-04-01", end: "2026-08-01" }}
        onChange={alCambiar}
        clearable
        today="2026-10"
        max="2026-11"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^Meses / }));
    await expect(
      await within(document.body).findByRole("option", { name: "jun 2026" }),
    ).toHaveAttribute("aria-selected", "true");
    /* Lo que el borde dice a la vista, dicho; y se puede dejar vacío. */
    within(document.body).getByRole("option", { name: "oct 2026, el mes en curso" });
    await userEvent.click(within(document.body).getByRole("button", { name: "Quitar" }));
    await expect(alCambiar).toHaveBeenLastCalledWith(null);
  },
};
