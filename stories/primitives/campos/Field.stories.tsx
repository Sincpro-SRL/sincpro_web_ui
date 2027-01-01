import {
  Button,
  cardBrand,
  CardCodeInput,
  CardExpiryInput,
  CardNumberInput,
  Checkbox,
  CheckList,
  CodeInput,
  ColorInput,
  CopyButton,
  DataField,
  DateValue,
  DensityProvider,
  DropZone,
  DurationInput,
  EmailInput,
  Field,
  FieldCopyProvider,
  FormActions,
  type FormMode,
  FormModeProvider,
  FormSection,
  IconButton,
  isExpiryValid,
  isPatternComplete,
  isValidCardNumber,
  NumberInput,
  PasswordInput,
  PatternInput,
  PhoneInput,
  Picker,
  SearchField,
  SegmentedControl,
  Select,
  Sheet,
  SheetGroup,
  SheetGroups,
  Suggest,
  Switch,
  Tag,
  TextArea,
  TextInput,
  UrlInput,
  UserChip,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { answerClipboard } from "../../support/clipboard";
import {
  CASH_ACCOUNTS,
  CITIES,
  CURRENCIES,
  CUSTOMER_KINDS,
  PAYMENT_TERMS,
  PRODUCT_CATEGORIES,
  SALE_WAREHOUSES,
  UNITS,
  WAREHOUSES,
} from "../../support/erp-forms";
import { onSlowPage } from "../../support/hydrate";

/**
 * Context: **los controles con los que se escribe un formulario**, todos sobre React Aria.
 * Escritos directo dentro de `Field`, toman del campo su rótulo, la ayuda y el error; fuera
 * de un campo se nombran con `aria-label`. Cada uno sabe dibujarse como dato en modo
 * lectura, y los números se escriben y se leen en el idioma de la copia (`es-BO`:
 * «1.234,56»), no en el del navegador.
 */
const meta: Meta = {
  title: "2 · Primitivas/Campos/Controles de formulario",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Veinte controles crudos en seis archivos, ninguno con rótulo asociado ni `aria-describedby`, todos de 24 px. Un `label` sin `htmlFor` no agranda el área de clic, y una ayuda sin enlazar es una que un lector de pantalla nunca lee. Hoy son todos de React Aria y se cablean solos dentro de `Field`.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function Card({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div
      className={`${wide ? "max-w-4xl" : "max-w-2xl"} rounded-box border border-line bg-surface p-4`}
    >
      {children}
    </div>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return <figcaption className="text-micro font-medium text-muted">{children}</figcaption>;
}

/** El alta de un cliente: un control de cada clase, todos en un mismo formulario. */
function AltaDeCliente() {
  const [razonSocial, setRazonSocial] = useState(
    "Importadora y Exportadora del Oriente Ltda.",
  );
  const [nit, setNit] = useState("3214569870");
  const [tipo, setTipo] = useState("empresa");
  const [ciudad, setCiudad] = useState("Santa Cruz de la Sierra");
  const [plazo, setPlazo] = useState("30");
  const [limite, setLimite] = useState<number | null>(25000);
  const [notas, setNotas] = useState("");
  const [bloquear, setBloquear] = useState(true);

  return (
    <FormSection
      title="Nuevo cliente"
      hint="Cada control con su rótulo asociado y su ayuda enlazada."
    >
      <Field label="Razón social" hint="Tal como figura en el NIT." required>
        <TextInput value={razonSocial} onChange={setRazonSocial} />
      </Field>

      <Field label="NIT" hint="Sin guiones ni espacios." required>
        <TextInput value={nit} onChange={setNit} mono spellCheck={false} />
      </Field>

      <Field
        label="Tipo"
        hint="Dos opciones y con lugar: se muestran. Esconderlas obliga a abrir para saber qué se puede elegir."
      >
        <SegmentedControl value={tipo} onChange={setTipo} options={CUSTOMER_KINDS} />
      </Field>

      <Field label="Ciudad" hint="Elegí una o escribí otra.">
        <Suggest value={ciudad} onChange={setCiudad} suggestions={CITIES} />
      </Field>

      <Field label="Plazo de pago" hint="Lo propone cada factura nueva de este cliente.">
        <Select value={plazo} onChange={setPlazo} options={PAYMENT_TERMS} />
      </Field>

      <Field label="Límite de crédito" hint="Lo que puede deber entre todas sus facturas.">
        <NumberInput
          value={limite}
          onChange={setLimite}
          min={0}
          step={100}
          format={{ style: "currency", currency: "BOB" }}
        />
      </Field>

      <Field label="Notas" hint="Las ve quien atiende al cliente, no el cliente.">
        <TextArea
          value={notas}
          onChange={setNotas}
          placeholder="horario de entrega, a quién llamar…"
        />
      </Field>

      <Switch checked={bloquear} onChange={setBloquear}>
        Bloquear ventas nuevas si supera el límite
      </Switch>

      <FormActions
        aside="El cliente queda activo al guardar."
        secondary={<Button role="ghost">Cancelar</Button>}
        primary={<Button role="primary">Guardar cliente</Button>}
      />
    </FormSection>
  );
}

export const Todos_los_controles: Story = {
  render: () => (
    <Card>
      <AltaDeCliente />
    </Card>
  ),
};

/** **El control adentro, sin cableado.** Escrito directo dentro de `Field`, el control toma
 *  del campo su `id`, el rótulo que lo nombra, la ayuda y el error que lo describen, y si
 *  está en error. Es la forma de escribir un formulario: un campo es una línea, no tres de
 *  cableado que alguien se puede olvidar — y olvidarse de `describedBy` es un error que un
 *  lector de pantalla nunca lee.
 *
 *  La render prop `{(aria) => …}` sigue existiendo para un control que no es del sistema.
 *  Una prop explícita en el control siempre le gana al campo. */
export const Directo: Story = {
  render: function Render() {
    const [cliente, setCliente] = useState("");
    const [plazo, setPlazo] = useState<number | null>(30);
    const [moneda, setMoneda] = useState("BOB");
    return (
      <Card>
        <div className="flex flex-col gap-4">
          <Field
            label="Cliente"
            required
            error={cliente === "" ? "Escribí la razón social con la que factura." : undefined}
          >
            <TextInput value={cliente} onChange={setCliente} />
          </Field>
          <Field label="Plazo de pago" hint="En días desde la fecha de la factura.">
            <NumberInput value={plazo} min={0} onChange={setPlazo} unit="días" />
          </Field>
          <Field label="Moneda">
            <Select value={moneda} onChange={setMoneda} options={CURRENCIES} />
          </Field>
        </div>
      </Card>
    );
  },
};

/** El error dice QUÉ hacer, no que algo está mal — el que se equivocó ya sabe que se
 *  equivocó; lo que no sabe es qué poner. Y nunca es SÓLO color: lleva ícono y texto,
 *  porque un borde rojo es invisible para quien no distingue el rojo y también para quien
 *  está mirando otra parte de la pantalla. */
export const ConError: Story = {
  render: function Render() {
    const [monto, setMonto] = useState<number | null>(5000);
    const [banco, setBanco] = useState("");
    const saldo = 4520;
    return (
      <Card>
        <div className="flex flex-col gap-4">
          <Field
            label="Monto del pago"
            hint="Lo que entró a la cuenta, no lo que dice la factura."
            error={
              monto !== null && monto > saldo
                ? "No puede superar el saldo de la factura FAC/2026/0118: Bs 4.520,00."
                : undefined
            }
            required
          >
            <NumberInput
              value={monto}
              onChange={setMonto}
              min={0}
              format={{ style: "currency", currency: "BOB" }}
            />
          </Field>
          <Field
            label="Banco"
            error={banco === "" ? "Elegí el banco donde entró el pago." : undefined}
            required
          >
            <Select
              value={banco}
              onChange={setBanco}
              placeholder="Elegí un banco…"
              options={[
                { value: "bmsc", label: "Banco Mercantil Santa Cruz" },
                { value: "bnb", label: "Banco Nacional de Bolivia" },
                { value: "union", label: "Banco Unión" },
              ]}
            />
          </Field>
        </div>
      </Card>
    );
  },
};

/** **Una nota de UN campo.** «Vence en 3 días» es de «Vencimiento», no de toda la factura:
 *  va pegada a su campo. Fuera de un registro ancho es una marca al lado del rótulo —forma y
 *  palabra, nunca sólo color— que abre la frase y su acción al apretarla; adentro de un
 *  registro con actividad, además, se lista en sus avisos y lleva de vuelta al campo (ver
 *  `4 · Vistas/Registro/Actividad y avisos › Con avisos`). Un lector de pantalla la oye con el campo: entra en
 *  su `aria-describedby`, después del error. */
export const ConNota: Story = {
  render: function Render() {
    const [vence, setVence] = useState("2/11/2026");
    return (
      <Card>
        <div className="flex flex-col gap-4">
          <Field
            label="Vencimiento"
            note={{
              tone: "warn",
              label: "Vence en 3 días",
              detail: "Sin pagos registrados todavía.",
            }}
          >
            <TextInput value={vence} onChange={setVence} />
          </Field>
          <DataField
            label="Cliente"
            value="Ferretería Sur S.R.L."
            note={{
              tone: "info",
              label: "Tiene una nota de crédito sin aplicar",
              detail: "NC/2026/0012 por Bs. 1.200,00.",
              action: (
                <Button role="ghost" size="sm">
                  Aplicar
                </Button>
              ),
            }}
          />
        </div>
      </Card>
    );
  },
};

/** **Los números se escriben como se leen acá.** «1.234,56» es mil doscientos treinta y
 *  cuatro con cincuenta y seis en Bolivia; un `<input type="number">` no lo entendía. El
 *  campo escribe y lee en el idioma de la copia, `format` decide si es moneda, porcentaje o
 *  un número con unidad, y las flechas (del teclado o del campo) suben y bajan de a `step`.
 *  Al salir del campo el valor se ajusta a `min`/`max`. Abajo, el `number` que recibe la
 *  aplicación: nunca un texto. */
export const Numeros: Story = {
  render: function Render() {
    const [precio, setPrecio] = useState<number | null>(1234.56);
    const [descuento, setDescuento] = useState<number | null>(0.1);
    const [cantidad, setCantidad] = useState<number | null>(12);
    const [peso, setPeso] = useState<number | null>(null);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Precio unitario" required>
            <NumberInput
              value={precio}
              onChange={setPrecio}
              min={0}
              format={{ style: "currency", currency: "BOB" }}
            />
          </Field>
          <Field label="Descuento" hint="Sobre el precio de lista.">
            <NumberInput
              value={descuento}
              onChange={setDescuento}
              min={0}
              max={1}
              step={0.01}
              format={{ style: "percent" }}
            />
          </Field>
          <Field label="Cantidad">
            <NumberInput value={cantidad} onChange={setCantidad} min={1} step={1} unit="u." />
          </Field>
          <Field label="Peso bruto" hint="Vacío si el producto es un servicio.">
            <NumberInput
              value={peso}
              onChange={setPeso}
              min={0}
              unit="kg"
              placeholder="sin peso"
            />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="valores" className="font-mono text-ink">
            {JSON.stringify({ precio, descuento, cantidad, peso })}
          </code>
        </p>
      </Card>
    );
  },
};

/** **Hacer la cuenta en el campo.** Quien carga importes tiene la calculadora al lado y copia el
 *  resultado a mano, que es donde está el error. Un signo después del número sigue desde él
 *  —`1250 * 1,13`—, `(` o `=` empiezan una cuenta nueva. Al lado se lee cuánto va dando, donde
 *  entra. Intro o salir del campo lo escriben, con el mínimo, el paso y los decimales del campo;
 *  Escape deja el número como estaba. */
export const HacerLaCuenta: Story = {
  render: function Render() {
    const [precio, setPrecio] = useState<number | null>(1250);
    const [descuento, setDescuento] = useState<number | null>(0.1);
    const [cantidad, setCantidad] = useState<number | null>(null);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Precio con impuesto">
            <NumberInput
              value={precio}
              onChange={setPrecio}
              min={0}
              format={{ style: "currency", currency: "BOB" }}
            />
          </Field>
          <Field label="Descuento">
            <NumberInput
              value={descuento}
              onChange={setDescuento}
              max={0.5}
              format={{ style: "percent" }}
            />
          </Field>
          <Field label="Unidades">
            <NumberInput value={cantidad} onChange={setCantidad} min={0} step={1} unit="u." />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          <code data-testid="valores" className="font-mono text-ink">
            {JSON.stringify({ precio, descuento, cantidad })}
          </code>
        </p>
      </Card>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const campo = (name: string) => canvas.getByRole("textbox", { name });
    const valores = () => JSON.parse(canvas.getByTestId("valores").textContent);
    await step("un signo sigue desde el número, y se lee cuánto va dando", async () => {
      await userEvent.click(campo("Precio con impuesto"));
      await userEvent.keyboard("*1,13");
      await expect(campo("Precio con impuesto")).toHaveValue("1250*1,13");
      await expect(canvas.getByRole("status")).toHaveTextContent("= 1412,5");
      await expect(valores().precio).toBe(1250);
      await userEvent.keyboard("{Enter}");
      await expect(valores().precio).toBe(1412.5);
      await expect(campo("Precio con impuesto")).toHaveValue("Bs\u00a01.412,50");
      await expect(campo("Precio con impuesto")).toHaveFocus();
    });
    await step("Escape deja el número como estaba", async () => {
      await userEvent.keyboard("/3{Escape}");
      await expect(campo("Precio con impuesto")).toHaveValue("Bs\u00a01.412,50");
      await expect(valores().precio).toBe(1412.5);
    });
    await step("lo que no se puede leer no se adivina", async () => {
      await userEvent.keyboard("/0{Enter}");
      await expect(campo("Precio con impuesto")).toHaveAttribute("aria-invalid", "true");
      await userEvent.tab();
      await expect(campo("Precio con impuesto")).toHaveValue("Bs\u00a01.412,50");
      await expect(valores().precio).toBe(1412.5);
    });
    await step("un porcentaje se escribe como se lee, y el máximo vale igual", async () => {
      await userEvent.click(campo("Descuento"));
      await userEvent.keyboard("+5{Enter}");
      await expect(valores().descuento).toBe(0.15);
      await userEvent.keyboard("*10{Enter}");
      await expect(valores().descuento).toBe(0.5);
    });
    await step("vacío, con el igual; y salir del campo la escribe", async () => {
      await userEvent.click(campo("Unidades"));
      await userEvent.keyboard("=12*24");
      await userEvent.tab();
      await expect(valores().cantidad).toBe(288);
      await expect(campo("Unidades")).toHaveValue("288");
    });
    await step(
      "con una cuenta abierta las flechas son del texto, no del número",
      async () => {
        await userEvent.click(campo("Unidades"));
        await userEvent.keyboard("+12{ArrowUp}{Home}{End}");
        await expect(campo("Unidades")).toHaveValue("288+12");
        await expect(valores().cantidad).toBe(288);
      },
    );
    await step("cambiado por otro lado, la cuenta era sobre otro número", async () => {
      const caja = campo("Unidades").closest<HTMLElement>('[data-ui="control"]')!;
      await userEvent.click(within(caja).getAllByRole("button")[0]!);
      await expect(campo("Unidades")).toHaveValue("289");
    });
    await step("borrar todo es dejarlo vacío", async () => {
      await userEvent.type(campo("Unidades"), "+");
      await userEvent.clear(campo("Unidades"));
      await userEvent.tab();
      await expect(valores().cantidad).toBe(null);
      await userEvent.type(campo("Unidades"), "288");
    });
    await step("un menos delante del número es su signo", async () => {
      const descuento = campo("Descuento") as HTMLInputElement;
      await userEvent.clear(descuento);
      await userEvent.type(descuento, "5");
      descuento.setSelectionRange(0, 0);
      await userEvent.keyboard("-");
      await userEvent.tab();
      await expect(valores().descuento).toBe(-0.05);
    });
    await step("un menos con todo seleccionado sigue siendo un negativo", async () => {
      const unidades = campo("Unidades");
      await userEvent.tripleClick(unidades);
      await userEvent.keyboard("-");
      await expect(unidades).toBeInTheDocument();
      await expect(canvas.queryByRole("status")).toBeNull();
    });
  },
};

/**
 * **El punto del teclado.** El teclado numérico tiene un solo signo, y el teléfono de quien lo usa
 * en inglés también: un punto. En español el punto va entre los miles, y «5.02» se guardaba como
 * quinientos dos. Se escribe como lo que es, la coma de los decimales, y vuelve a ser de los miles
 * cuando lo siguen tres cifras: «1.200» es mil doscientos, como se lee lo que se pega de una
 * planilla. La caja muestra siempre lo que se va a guardar.
 */
export const ElPuntoDelTeclado: Story = {
  render: function Render() {
    const [importe, setImporte] = useState<number | null>(null);
    const [peso, setPeso] = useState<number | null>(1200);
    const [cajas, setCajas] = useState<number | null>(null);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Importe">
            <NumberInput
              value={importe}
              onChange={setImporte}
              format={{ style: "currency", currency: "BOB" }}
            />
          </Field>
          <Field label="Peso">
            <NumberInput value={peso} onChange={setPeso} unit="kg" />
          </Field>
          <Field label="Cajas">
            <NumberInput
              value={cajas}
              onChange={setCajas}
              format={{ maximumFractionDigits: 0 }}
            />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          <code data-testid="valores" className="font-mono text-ink">
            {JSON.stringify({ importe, peso, cajas })}
          </code>
        </p>
      </Card>
    );
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const campo = (name: string) => canvas.getByRole<HTMLInputElement>("textbox", { name });
    const valores = () => JSON.parse(canvas.getByTestId("valores").textContent);
    /* El teclado numérico, que no está en el mapa de fábrica. */
    const persona = userEvent.setup({
      keyboardMap: [
        ..."0123456789.,*".split("").map((key) => ({ key, code: key })),
        ...["Tab", "Enter", "Backspace", "End"].map((key) => ({ key, code: key })),
        { key: ".", code: "NumpadDecimal" },
      ],
    });
    const escribir = async (name: string, teclas: string) => {
      await persona.click(campo(name));
      campo(name).select();
      await persona.keyboard(teclas);
    };
    await step(
      "un punto con dos cifras es de los decimales, y se ve al escribirlo",
      async () => {
        await escribir("Importe", "5.02");
        await expect(campo("Importe")).toHaveValue("5,02");
        await persona.tab();
        await expect(valores().importe).toBe(5.02);
        await expect(campo("Importe")).toHaveValue("Bs\u00a05,02");
      },
    );
    await step("con tres cifras es de los miles, como se escriben a mano", async () => {
      for (const [teclas, valor] of [
        ["1.200", 1200],
        ["12.500,75", 12500.75],
        ["1.200.300", 1200300],
        ["1.200.5", 1200.5],
      ] as const) {
        await escribir("Importe", teclas);
        await persona.tab();
        await expect(valores().importe).toBe(valor);
      }
    });
    await step("medio kilo empieza por el punto", async () => {
      await escribir("Peso", ".5{Enter}");
      await expect(valores().peso).toBe(0.5);
      await escribir("Peso", "0.125{Enter}");
      await expect(valores().peso).toBe(0.125);
    });
    await step("el del teclado numérico es siempre de los decimales", async () => {
      await escribir("Peso", "1[NumpadDecimal]250{Enter}");
      await expect(valores().peso).toBe(1.25);
    });
    await step(
      "los puntos que puso el campo son de los miles, se borre lo que se borre",
      async () => {
        await escribir("Peso", "1200{Enter}");
        await expect(campo("Peso")).toHaveValue("1.200");
        await persona.keyboard("[End][Backspace][Tab]");
        await expect(valores().peso).toBe(120);
      },
    );
    await step("lo que se pega se lee igual", async () => {
      await persona.click(campo("Importe"));
      campo("Importe").select();
      await persona.paste("5.02");
      await expect(campo("Importe")).toHaveValue("Bs\u00a05,02");
      campo("Importe").select();
      await persona.paste("Bs. 1.450,50");
      await persona.tab();
      await expect(valores().importe).toBe(1450.5);
    });
    await step("una cuenta sigue desde lo que se ve", async () => {
      await escribir("Importe", "5.02*2{Enter}");
      await expect(valores().importe).toBe(10.04);
    });
    await step("donde no hay decimales el punto sólo puede ser de los miles", async () => {
      await escribir("Cajas", "1.200{Enter}");
      await expect(valores().cajas).toBe(1200);
    });
  },
};

/** El mismo formulario en las dos densidades. En compacta la ayuda pasa al `title` del
 *  rótulo — pero el error se sigue dibujando siempre. */
export const LasDosDensidades: Story = {
  render: () => (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-2">
        <h3 className="text-lead font-medium text-ink">cómoda</h3>
        <div className="rounded-box border border-line bg-surface p-4">
          <AltaDeCliente />
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-lead font-medium text-ink">compacta</h3>
        <div className="rounded-box border border-line bg-surface p-4">
          <DensityProvider value="compact">
            <AltaDeCliente />
          </DensityProvider>
        </div>
      </section>
    </div>
  ),
};

/**
 * **La misma ficha, mirada y editada.**
 *
 * Es el mismo árbol de componentes: lo único que cambia es el `FormModeProvider` de arriba.
 * En lectura los controles NO se apagan — se convierten en el dato. Un `<input disabled>`
 * sigue dibujando la caja y el borde de algo donde se escribe, y una ficha entera así son
 * doce cajas vacías de sentido.
 *
 * Apretá **Editar** y fijate que no se mueve nada de lugar: el rótulo está en la misma
 * vertical en los dos modos, que es lo que permite ir y volver sin que la pantalla se
 * reacomode.
 */
export const MirarYEditar: Story = {
  render: function Render() {
    const [modo, setModo] = useState<FormMode>("read");
    const [nombre, setNombre] = useState("Licencia de usuario adicional — Odoo Enterprise");
    const [codigo, setCodigo] = useState("LIC-ODOO-USR");
    const [unidad, setUnidad] = useState("licencia");
    const [categoria, setCategoria] = useState("licencias");
    const [precio, setPrecio] = useState<number | null>(350);
    const [costo, setCosto] = useState<number | null>(212.4);
    const [minimo, setMinimo] = useState<number | null>(0);
    const [almacen, setAlmacen] = useState("LPZ");
    const [vendible, setVendible] = useState(true);
    const [descripcion, setDescripcion] = useState(
      "Una licencia por usuario activo y por mes.\nSe factura junto con el soporte mensual.",
    );

    return (
      <div className="flex flex-col gap-5 bg-ground p-8">
        <div className="flex items-center gap-3">
          <Button
            role={modo === "read" ? "primary" : "secondary"}
            onClick={() => setModo(modo === "read" ? "edit" : "read")}
          >
            {modo === "read" ? "Editar" : "Dejar de editar"}
          </Button>
          <span className="text-micro text-muted">
            modo: {modo === "read" ? "lectura" : "edición"}
          </span>
        </div>

        <div className="max-w-4xl rounded-box border border-line bg-surface p-6">
          <FormModeProvider value={modo}>
            <div className="flex flex-col gap-6">
              <FormSection
                title="Producto"
                hint="Cómo se vende y cómo aparece en la factura."
                columns={2}
                actions={
                  modo === "edit" ? (
                    <IconButton
                      icon={Sparkles}
                      label="Sugerir la categoría por el nombre"
                      size="sm"
                      tone="action"
                    />
                  ) : undefined
                }
              >
                <Field label="Nombre" layout="inline" required>
                  <TextInput value={nombre} onChange={setNombre} />
                </Field>
                <Field label="Código interno" layout="inline" hint="El que se escanea.">
                  <TextInput value={codigo} onChange={setCodigo} mono spellCheck={false} />
                </Field>
                <Field label="Unidad" layout="inline">
                  <Suggest value={unidad} onChange={setUnidad} suggestions={UNITS} />
                </Field>
                <Field label="Categoría" layout="inline" required>
                  <Select
                    value={categoria}
                    onChange={setCategoria}
                    options={PRODUCT_CATEGORIES}
                  />
                </Field>
              </FormSection>

              <FormSection
                title="Precio y stock"
                hint="El precio incluye el IVA; el costo no."
                columns={2}
              >
                <Field label="Precio de venta" layout="inline" required>
                  <NumberInput
                    value={precio}
                    onChange={setPrecio}
                    min={0}
                    format={{ style: "currency", currency: "BOB" }}
                  />
                </Field>
                <Field label="Costo" layout="inline">
                  <NumberInput
                    value={costo}
                    onChange={setCosto}
                    min={0}
                    format={{ style: "currency", currency: "BOB" }}
                  />
                </Field>
                <Field label="Stock mínimo" layout="inline" hint="Debajo de esto avisa.">
                  <NumberInput value={minimo} onChange={setMinimo} min={0} unit="u." />
                </Field>
                <Field label="Almacén" layout="inline">
                  <Select value={almacen} onChange={setAlmacen} options={WAREHOUSES} />
                </Field>
                <Field label="Se puede vender" layout="inline">
                  <Switch checked={vendible} onChange={setVendible}>
                    aparece en cotizaciones y facturas
                  </Switch>
                </Field>
                <Field label="Descripción de venta" layout="inline">
                  <TextArea value={descripcion} onChange={setDescripcion} />
                </Field>
              </FormSection>

              {/* Los datos que NUNCA se editan van con `DataField` y no con un control
                  apagado: quién lo creó y cuándo no son campos. */}
              <FormSection title="Historia" columns={2}>
                <DataField
                  label="Creado por"
                  layout="inline"
                  value={<UserChip name="Josefa Muñoz" size="sm" />}
                />
                <DataField
                  label="Creado"
                  layout="inline"
                  value={<DateValue when="2026-03-02T14:21:00Z" format="exact" />}
                />
                <DataField label="Stock disponible" layout="inline" value="1.552 u." />
                <DataField
                  label="Estado"
                  layout="inline"
                  value={<Tag tone="good">activo</Tag>}
                />
                <DataField
                  label="Última compra"
                  layout="inline"
                  value={null}
                  hint="Es un servicio: no se compra."
                />
              </FormSection>

              {modo === "edit" ? (
                <FormActions
                  aside="El precio nuevo vale para las cotizaciones que se hagan desde ahora."
                  secondary={<Button onClick={() => setModo("read")}>Cancelar</Button>}
                  primary={
                    <Button role="primary" onClick={() => setModo("read")}>
                      Guardar producto
                    </Button>
                  }
                />
              ) : null}
            </div>
          </FormModeProvider>
        </div>
      </div>
    );
  },
};

/**
 * **Rótulo a la izquierda o arriba.** No es gusto: es ancho.
 *
 * En línea todos los valores arrancan en la misma vertical, así que el ojo baja por una
 * columna en vez de rebotar — y veinte campos entran en la mitad del alto. Necesita ancho:
 * en un cajón angosto el rótulo se come el campo, y ahí va apilado.
 *
 * Un botón puede colgar del campo (`action`) y otro de la sección (`actions`). Lo de abajo,
 * en cambio, cierra el formulario ENTERO — mezclarlos hace dudar de qué guarda qué.
 */
export const DosDisposiciones: Story = {
  render: function Render() {
    const [a, setA] = useState("Pago de factura FAC/2026/0118 — Distribuidora Andina");
    const [b, setB] = useState("Pago de factura FAC/2026/0118 — Distribuidora Andina");
    return (
      <div className="grid gap-6 bg-ground p-8 md:grid-cols-2">
        <figure className="flex flex-col gap-2">
          <Caption>apilado · el angosto</Caption>
          <div className="rounded-box border border-line bg-surface p-4">
            <Field label="Glosa del asiento" hint="La lee el contador en el libro diario.">
              <TextInput value={a} onChange={setA} />
            </Field>
          </div>
        </figure>
        <figure className="flex flex-col gap-2">
          <Caption>en línea · con ancho, y con un botón del campo</Caption>
          <div className="rounded-box border border-line bg-surface p-4">
            <Field
              label="Glosa del asiento"
              layout="inline"
              hint="La lee el contador en el libro diario."
              action={
                <IconButton
                  icon={Trash2}
                  label="Limpiar"
                  size="sm"
                  onClick={() => setB("")}
                />
              }
            >
              <TextInput value={b} onChange={setB} />
            </Field>
          </div>
        </figure>
      </div>
    );
  },
};

function EdicionEnLaHoja() {
  const [mode, setMode] = useState<FormMode>("read");
  const [plazo, setPlazo] = useState<number | null>(30);
  const [referencia, setReferencia] = useState("OC-2026-0457");
  const [moneda, setMoneda] = useState("BOB");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <p className="text-micro text-muted">los mismos grupos, mirar o escribir</p>
        <Button
          role="ghost"
          size="sm"
          onClick={() => setMode((m) => (m === "read" ? "edit" : "read"))}
        >
          {mode === "read" ? "editar" : "sólo lectura"}
        </Button>
      </div>
      <FormModeProvider value={mode}>
        <Sheet layout="horizontal">
          <SheetGroups columns={2}>
            <SheetGroup title="Condiciones" hint="Lo que se acordó con el cliente.">
              <Field label="Plazo" hint="Días desde la emisión.">
                <NumberInput value={plazo} onChange={setPlazo} min={0} unit="días" />
              </Field>
              <Field label="Moneda">
                <Select value={moneda} onChange={setMoneda} options={CURRENCIES} />
              </Field>
            </SheetGroup>
            <SheetGroup>
              <Field label="Orden de compra">
                <TextInput value={referencia} onChange={setReferencia} mono />
              </Field>
            </SheetGroup>
          </SheetGroups>
        </Sheet>
      </FormModeProvider>
    </div>
  );
}

/** La hoja del registro —la cabecera de una factura—: dos geometrías, y grupos en columnas. */
export const Hoja: Story = {
  render: () => (
    <div className="flex max-w-4xl flex-col gap-8">
      <figure className="flex flex-col gap-2">
        <Caption>stacked · el rótulo arriba</Caption>
        <div className="rounded-box border border-line bg-surface p-6">
          <Sheet
            columns={2}
            layout="stacked"
            fields={[
              {
                label: "Número",
                value: "FAC/2026/0118",
                mono: true,
                hint: "Lo asigna el sistema al publicar.",
              },
              {
                label: "Emitida",
                value: <DateValue when="2026-10-22T10:13:00" format="exact" />,
                hint: "Fecha y hora de la emisión fiscal.",
              },
              { label: "Total", value: "Bs 18.920,00", hint: "IVA incluido." },
              { label: "Estado", value: <Tag tone="bad">vencida</Tag> },
            ]}
          />
        </div>
      </figure>
      <figure className="flex flex-col gap-2">
        <Caption>horizontal · el rótulo a la izquierda</Caption>
        <div className="rounded-box border border-line bg-surface p-6">
          <Sheet
            columns={2}
            layout="horizontal"
            fields={[
              {
                label: "Número",
                value: "FAC/2026/0118",
                mono: true,
                hint: "Lo asigna el sistema al publicar.",
              },
              {
                label: "Emitida",
                value: <DateValue when="2026-10-22T10:13:00" format="exact" />,
                hint: "Fecha y hora de la emisión fiscal.",
              },
              { label: "Total", value: "Bs 18.920,00" },
              { label: "Estado", value: <Tag tone="bad">vencida</Tag> },
            ]}
          />
        </div>
      </figure>
      <figure className="flex flex-col gap-2">
        <Caption>grupos en la hoja · título opcional</Caption>
        <div className="flex flex-col gap-6 rounded-box border border-line bg-surface p-6">
          <div className="flex flex-col gap-2">
            <p className="text-micro text-muted">sin título — la raya es el grupo</p>
            <Sheet layout="horizontal">
              <SheetGroups columns={2}>
                <SheetGroup>
                  <DataField label="Cliente" value="Distribuidora Andina S.R.L." />
                  <DataField label="NIT" value="1028457021" mono />
                  <DataField label="Vendedor" value="Carla Rojas" />
                </SheetGroup>
                <SheetGroup>
                  <DataField label="Vence" value="21/11/2026" />
                </SheetGroup>
              </SheetGroups>
            </Sheet>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-micro text-muted">
              con título en una columna, sin título en la otra
            </p>
            <Sheet layout="horizontal">
              <SheetGroups columns={2}>
                <SheetGroup title="Cliente" hint="A quién se le factura.">
                  <DataField
                    label="Razón social"
                    value="Distribuidora Andina S.R.L."
                    hint="Tal como figura en el NIT."
                  />
                  <DataField label="NIT" value="1028457021" mono />
                  <DataField label="Ciudad" value="La Paz" />
                </SheetGroup>
                <SheetGroup>
                  <DataField label="Vence" value="21/11/2026" />
                </SheetGroup>
              </SheetGroups>
            </Sheet>
          </div>
          <EdicionEnLaHoja />
        </div>
      </figure>
    </div>
  ),
};

/** **Varias respuestas a la vista.** Un `Checkbox` es una respuesta que espera al guardar —
 *  no un `Switch`, que cambia algo ya—; a medias (`mixed`) es el padre de un grupo donde
 *  sólo algunos están prendidos, y apretarlo los prende TODOS. `CheckList` es lo que una
 *  pila de checks no puede: cada fila con su nombre y qué es, y un solo paso de Tab — las
 *  flechas se mueven, Espacio marca. El código de cuenta va en `mono` porque lo escribió la
 *  máquina; el nombre, no. */
export const Seleccion: Story = {
  render: function Render() {
    const [cuentas, setCuentas] = useState<string[]>(["1.1.1.01", "1.1.2.01"]);
    const [almacenes, setAlmacenes] = useState<string[]>(["LPZ"]);
    const [enviar, setEnviar] = useState(true);
    const todos = almacenes.length === SALE_WAREHOUSES.length;
    return (
      <div className="flex max-w-md flex-col gap-5">
        <Checkbox
          checked={enviar}
          onChange={setEnviar}
          label="Enviar la factura por correo al publicarla"
        />
        <div className="flex flex-col gap-2">
          <Checkbox
            checked={todos}
            mixed={!todos && almacenes.length > 0}
            onChange={(next) => setAlmacenes(next ? SALE_WAREHOUSES.map((w) => w.value) : [])}
            label="Vender desde todos los almacenes"
          />
          <div className="flex flex-col gap-2 pl-6">
            {SALE_WAREHOUSES.map((w) => (
              <Checkbox
                key={w.value}
                checked={almacenes.includes(w.value)}
                onChange={(next) =>
                  setAlmacenes(
                    next ? [...almacenes, w.value] : almacenes.filter((v) => v !== w.value),
                  )
                }
                label={w.label}
              />
            ))}
          </div>
        </div>
        <CheckList
          mono
          label="Cuentas que entran al flujo de caja"
          emptyLabel="ninguna"
          value={cuentas}
          onChange={setCuentas}
          items={CASH_ACCOUNTS}
        />
        <p className="text-micro text-muted">
          elegidas:{" "}
          <code data-testid="cuentas" className="font-mono text-ink">
            {cuentas.join(", ")}
          </code>
        </p>
      </div>
    );
  },
};

/** Arrastrar o elegir un archivo: el XML de la factura de un proveedor. Vive en un diálogo,
 *  no encima de la lista. */
export const ZonaDeArchivo: Story = {
  render: () => (
    <div className="max-w-md rounded-box border border-line bg-surface p-4">
      <DropZone accept=".xml,application/xml" onFile={() => {}} onCancel={() => {}} />
    </div>
  ),
};

/**
 * **Copiar sin entrar.** Cada campo trae un botón chico de copiar junto a su rótulo, en
 * lectura y en edición: pasá el puntero, o enfocate en el campo, y aparece; en una pantalla
 * táctil está siempre. El tabulador no para ahí: recorre los controles, y el botón se
 * pulsa con el puntero. Copia lo que se VE —el nombre del cliente aunque el campo sea un
 * vínculo que abre su ficha, el monto formateado, la fecha armada—, así que lo que se pega es
 * lo que se leía.
 *
 * Nunca se impone: `copy="…"` copia otra cosa (acá, el NIT solo, sin el nombre), `copy={false}`
 * lo saca de un campo, y `FieldCopyProvider value={false}` de un formulario entero.
 */
export const CopiarSinEntrar: Story = {
  render: function Render() {
    const [cliente, setCliente] = useState("c1");
    const [referencia, setReferencia] = useState("OC-CSG-2026-0412");
    const [monto, setMonto] = useState<number | null>(31490);
    return (
      <div className="bg-ground p-8">
        <div className="max-w-(--container-sheet) rounded-box border border-line bg-surface p-6">
          <SheetGroups columns={2}>
            <SheetGroup title="En lectura">
              <DataField label="Cliente" value="Clínica San Gabriel S.A." />
              <DataField label="NIT" value="1020304050" mono copy="1020304050" />
              <DataField
                label="Vence"
                value={<DateValue when="2026-11-12" format="date" />}
              />
              <DataField label="Nota interna" value="Sólo para el equipo" copy={false} />
              <DataField label="Contacto" value={null} />
            </SheetGroup>
            <SheetGroup title="En edición">
              <Field label="Cliente">
                <Picker
                  items={[
                    { id: "c1", name: "Clínica San Gabriel S.A.", meta: "NIT 1020304050" },
                    { id: "c2", name: "Ferretería El Progreso", meta: "NIT 4587123018" },
                  ]}
                  value={cliente}
                  onChange={setCliente}
                />
              </Field>
              <Field label="Referencia del cliente">
                <TextInput value={referencia} onChange={setReferencia} mono />
              </Field>
              <Field label="Importe adeudado">
                <NumberInput value={monto} onChange={setMonto} unit="Bs." />
              </Field>
            </SheetGroup>
          </SheetGroups>
          {/* A form where copying means nothing — a login, a wizard — turns it off once. */}
          <FieldCopyProvider value={false}>
            <SheetGroups columns={2}>
              <SheetGroup title="Sin botones de copiar (FieldCopyProvider)">
                <DataField label="Usuario" value="agutierrez" />
              </SheetGroup>
              <SheetGroup title="El botón suelto (CopyButton)">
                <DataField
                  label="CUF"
                  mono
                  value="46D3A1F8B2C7…"
                  action={
                    <CopyButton value="46D3A1F8B2C70E5D9A4F1B6C3E8D2A7F5B0C9E1D4A6F8B3C" />
                  }
                />
              </SheetGroup>
            </SheetGroups>
          </FieldCopyProvider>
        </div>
      </div>
    );
  },
};

/**
 * **Copiar, al lado de la ayuda.** En una pantalla táctil el `?` responde 44 px alrededor de su dibujo,
 * para que un dedo le acierte, y ese alcance tapa el botón de copiar de al lado. Apretado en su centro
 * responde el botón, y no la ayuda: antes de copiar y también mientras dice «Copiado».
 */
export const CopiarJuntoALaAyuda: Story = {
  beforeEach: () => answerClipboard(() => Promise.resolve()),
  render: () => (
    <div className="bg-surface p-8" data-pointer="touch">
      <DataField label="NIT" hint="Sin guiones ni espacios." value="1020304050" mono />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const answers = async (button: HTMLElement) => {
      /* While it comes into view it is a layer of its own, over everything. */
      await waitFor(() =>
        expect(getComputedStyle(button.parentElement ?? button).opacity).toBe("1"),
      );
      const { left, top, width, height } = button.getBoundingClientRect();
      const pressed = document.elementFromPoint(left + width / 2, top + height / 2);
      return pressed?.closest("button")?.getAttribute("aria-label");
    };
    const ayuda = canvas.getByRole("button", { name: /^Sin guiones/ });
    ayuda.focus();
    await expect(await answers(canvas.getByRole("button", { name: /^Copiar/ }))).toMatch(
      /^Copiar/,
    );
    await expect(await answers(ayuda)).toMatch(/^Sin guiones/);
    await userEvent.click(canvas.getByRole("button", { name: /^Copiar/ }));
    const copiado = await canvas.findByRole("button", { name: "Copiado" });
    await expect(await answers(copiado)).toBe("Copiado");
  },
};

/**
 * **Lo que no se muestra entero: una contraseña y una tarjeta.**
 *
 * La contraseña se escribe oculta; el ojo la muestra y la vuelve a ocultar, y si Bloq Mayús
 * está activado lo dice abajo. En lectura nunca aparece: siempre los mismos ocho puntos, sea
 * cual sea el largo, y el botón de copiar no copia los puntos.
 *
 * La tarjeta guarda sólo los DÍGITOS y se escribe agrupada según la marca (Amex 4-6-5, el
 * resto 4-4-4-4), con la marca nombrada en cuanto los primeros dígitos la dicen. El cursor se
 * queda donde estaba aunque aparezcan los espacios. Si el número no cierra —Luhn, largo de la
 * marca— el formulario lo dice al salir del campo, con `isValidCardNumber`. En lectura: la
 * marca y los últimos cuatro.
 */
export const DatosSensibles: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const clave = canvas.getByLabelText("Contraseña", { selector: "input" });
    await userEvent.type(clave, "Secreto-2026");
    await expect(clave).toHaveAttribute("type", "password");
    await userEvent.click(canvas.getByRole("button", { name: "Mostrar contraseña" }));
    await expect(clave).toHaveAttribute("type", "text");
    await userEvent.click(canvas.getByRole("button", { name: "Ocultar contraseña" }));
    await expect(clave).toHaveAttribute("type", "password");

    const tarjeta = canvas.getByLabelText("Número de tarjeta", { selector: "input" });
    await userEvent.type(tarjeta, "4242424242424241");
    await expect(tarjeta).toHaveValue("4242 4242 4242 4241");
    await expect(canvas.getByTestId("guardado")).toHaveTextContent('"4242424242424241"');
    await userEvent.tab();
    await expect(canvas.getByText(/no es válido/)).toBeVisible();

    /* Corregir el último dígito: el error se va. */
    await userEvent.type(tarjeta, "{backspace}2");
    await expect(tarjeta).toHaveValue("4242 4242 4242 4242");
    await userEvent.tab();
    await expect(canvas.queryByText(/no es válido/)).toBeNull();
  },
  render: function Render() {
    const [clave, setClave] = useState("");
    const [tarjeta, setTarjeta] = useState("");
    const [intento, setIntento] = useState(false);
    const error =
      intento && tarjeta !== "" && !isValidCardNumber(tarjeta)
        ? "El número no es válido: revisá los dígitos, o probá con otra tarjeta."
        : undefined;
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contraseña" hint="Al menos 12 caracteres.">
            <PasswordInput value={clave} onChange={setClave} autoComplete="new-password" />
          </Field>
          <Field label="Número de tarjeta" error={error}>
            {/* The error is said on leaving the field, not while the number is half typed. */}
            <div onBlur={() => setIntento(true)} className="contents">
              <CardNumberInput
                value={tarjeta}
                onChange={(next) => {
                  setTarjeta(next);
                  setIntento(false);
                }}
                placeholder="1234 5678 9012 3456"
              />
            </div>
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="guardado" className="font-mono text-ink">
            {JSON.stringify(tarjeta)}
          </code>
        </p>
        <FormModeProvider value="read">
          <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <Field label="Contraseña (lectura)">
              <PasswordInput value="Secreto-2026" />
            </Field>
            <Field label="Tarjeta (lectura)">
              <CardNumberInput value="378282246310005" />
            </Field>
            <Field label="Guardada: sólo los últimos cuatro">
              <CardNumberInput value="4444" brand="mastercard" />
            </Field>
          </div>
        </FormModeProvider>
      </Card>
    );
  },
};

/**
 * **Correo, teléfono y web: texto que es una DIRECCIÓN.** En edición cada uno pide su teclado
 * (en el teléfono, el numérico), su autocompletado y no subraya «agutierrez@» como error. En
 * lectura es un enlace: `mailto:`, `tel:` —y WhatsApp con `whatsapp`—, la web en otra pestaña
 * y leída sin `https://`. Lo escrito nunca se vuelve un enlace que ejecuta algo: una web
 * «javascript:…» se lee como texto.
 */
export const Direcciones: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const correo = canvas.getByLabelText("Correo", { selector: "input" });
    await userEvent.clear(correo);
    await userEvent.type(correo, "compras@progreso.bo");
    await expect(canvas.getByRole("link", { name: "compras@progreso.bo" })).toHaveAttribute(
      "href",
      "mailto:compras@progreso.bo",
    );
    const web = canvas.getByLabelText("Sitio web", { selector: "input" });
    await userEvent.clear(web);
    await userEvent.type(web, "www.progreso.bo");
    await expect(canvas.getByRole("link", { name: /^progreso\.bo/ })).toHaveAttribute(
      "href",
      "https://www.progreso.bo/",
    );
    await expect(canvas.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
      "href",
      "https://wa.me/59171234567",
    );
  },
  render: function Render() {
    const [correo, setCorreo] = useState("ventas@sangabriel.bo");
    const [telefono, setTelefono] = useState("+591 7 123-4567");
    const [web, setWeb] = useState("https://www.sangabriel.bo");
    const campos = (
      <>
        <Field label="Correo">
          <EmailInput value={correo} onChange={setCorreo} placeholder="nombre@empresa.bo" />
        </Field>
        <Field label="Teléfono">
          <PhoneInput value={telefono} onChange={setTelefono} whatsapp />
        </Field>
        <Field label="Sitio web">
          <UrlInput value={web} onChange={setWeb} placeholder="empresa.bo" />
        </Field>
      </>
    );
    return (
      <Card>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-4">{campos}</div>
          <FormModeProvider value="read">
            <div className="flex flex-col gap-4 border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
              <Field label="Correo (lectura)">
                <EmailInput value={correo} />
              </Field>
              <Field label="Teléfono (lectura)">
                <PhoneInput value={telefono} whatsapp />
              </Field>
              <Field label="Sitio web (lectura)">
                <UrlInput value={web} />
              </Field>
              <Field label="Una web que no es un enlace">
                <UrlInput value="javascript:alert(1)" />
              </Field>
            </div>
          </FormModeProvider>
        </div>
      </Card>
    );
  },
};

/**
 * **La tarjeta entera.** El número reconoce la marca, y la marca decide el largo del código
 * de seguridad: tres, o cuatro en una Amex. El vencimiento se escribe «MM/AA» —«4» ya es
 * «04/»— y el formulario dice si ya venció con `isExpiryValid` (vale hasta el último día de su
 * mes). En lectura, el código nunca aparece.
 */
export const TarjetaCompleta: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const vence = canvas.getByLabelText("Vence", { selector: "input" });
    await userEvent.type(vence, "428");
    await expect(vence).toHaveValue("04/28");
    const numero = canvas.getByLabelText("Número", { selector: "input" });
    await userEvent.type(numero, "3782");
    const codigo = canvas.getByLabelText("Código de seguridad", { selector: "input" });
    await userEvent.type(codigo, "123456");
    await expect(codigo).toHaveValue("1234");
  },
  render: function Render() {
    const [numero, setNumero] = useState("");
    const [vence, setVence] = useState("");
    const [codigo, setCodigo] = useState("");
    const vencida = vence.length === 4 && !isExpiryValid(vence);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Número">
            <CardNumberInput value={numero} onChange={setNumero} />
          </Field>
          <Field
            label="Vence"
            error={vencida ? "La tarjeta ya venció: usá otra." : undefined}
          >
            <CardExpiryInput value={vence} onChange={setVence} />
          </Field>
          <Field label="Código de seguridad" copy={false}>
            <CardCodeInput value={codigo} onChange={setCodigo} brand={cardBrand(numero)} />
          </Field>
        </div>
        <FormModeProvider value="read">
          <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <Field label="Número (lectura)">
              <CardNumberInput value="378282246310005" />
            </Field>
            <Field label="Vence (lectura)">
              <CardExpiryInput value="0930" />
            </Field>
            <Field label="Código (lectura)">
              <CardCodeInput value="1234" brand="amex" />
            </Field>
          </div>
        </FormModeProvider>
      </Card>
    );
  },
};

/**
 * **Duración: se guarda en horas, se lee en horas y minutos.** «8,5» es lo que suma un parte de
 * horas; «8:30» es lo que dice la persona. Se escribe como salga —«8:30», «8,5», «8h30», «45m»—
 * y al salir del campo se redibuja «h:mm». Algo que no es una duración vuelve al último valor
 * bueno, nunca a cero. ↑/↓ suman o restan 15 minutos.
 */
export const Duraciones: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const horas = canvas.getByLabelText("Horas trabajadas", { selector: "input" });
    await userEvent.clear(horas);
    await userEvent.type(horas, "7h45");
    await userEvent.tab();
    await expect(horas).toHaveValue("7:45");
    await expect(canvas.getByTestId("horas")).toHaveTextContent("7.75");
    await userEvent.click(horas);
    await userEvent.keyboard("{ArrowUp}");
    await expect(horas).toHaveValue("8:00");
    await userEvent.clear(horas);
    await userEvent.type(horas, "ocho");
    await userEvent.tab();
    await expect(horas).toHaveValue("8:00");
  },
  render: function Render() {
    const [horas, setHoras] = useState<number | null>(8.5);
    const [estimado, setEstimado] = useState<number | null>(null);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Horas trabajadas">
            <DurationInput value={horas} onChange={setHoras} />
          </Field>
          <Field label="Estimado" hint="Vacío si todavía no se estimó.">
            <DurationInput value={estimado} onChange={setEstimado} />
          </Field>
          <Field label="Horas (lectura)" mode="read">
            <DurationInput value={horas} />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="horas" className="font-mono text-ink">
            {JSON.stringify(horas)}
          </code>
        </p>
      </Card>
    );
  },
};

/**
 * **Unidad y redondeo.** La unidad —o la moneda— se elige en la misma caja del número; el número
 * no se convierte: decir cuánto es un kilo en toneladas es de la aplicación. Y el VALOR se
 * redondea al confirmarlo: el efectivo a 0,05 (no circula la moneda de un centavo), una caja a
 * la unidad, un kilo al gramo. Lo que se guarda es lo que se ve.
 */
export const UnidadYRedondeo: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const efectivo = canvas.getByLabelText("Cobro en efectivo", { selector: "input" });
    await userEvent.clear(efectivo);
    await userEvent.type(efectivo, "12,13");
    await userEvent.tab();
    await expect(canvas.getByTestId("valores")).toHaveTextContent('"efectivo":12.15');
    await userEvent.selectOptions(
      canvas.getByRole("combobox", { name: /^Unidad Peso despachado/ }),
      "t",
    );
    await expect(canvas.getByTestId("valores")).toHaveTextContent('"unidad":"t"');
  },
  render: function Render() {
    const [peso, setPeso] = useState<number | null>(1250);
    const [unidad, setUnidad] = useState("kg");
    const [monto, setMonto] = useState<number | null>(500);
    const [moneda, setMoneda] = useState("BOB");
    const [efectivo, setEfectivo] = useState<number | null>(12.1);
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Peso despachado">
            <NumberInput
              value={peso}
              onChange={setPeso}
              rounding={{ increment: 0.001 }}
              units={{
                options: [
                  { id: "g", label: "g" },
                  { id: "kg", label: "kg" },
                  { id: "t", label: "t" },
                ],
                value: unidad,
                onChange: setUnidad,
              }}
            />
          </Field>
          <Field label="Anticipo">
            <NumberInput
              value={monto}
              onChange={setMonto}
              format={{ style: "currency", currency: moneda }}
              units={{
                options: [
                  { id: "BOB", label: "Bs" },
                  { id: "USD", label: "USD" },
                ],
                value: moneda,
                onChange: setMoneda,
              }}
            />
          </Field>
          <Field label="Cobro en efectivo" hint="Redondeado a 0,05.">
            <NumberInput
              value={efectivo}
              onChange={setEfectivo}
              rounding={{ increment: 0.05 }}
              format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              unit="Bs."
            />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="valores" className="font-mono text-ink">
            {JSON.stringify({ peso, unidad, monto, moneda, efectivo })}
          </code>
        </p>
      </Card>
    );
  },
};

/**
 * **Identificadores con forma fija.** Un NIT, un CI, una cuenta, un IBAN: se guardan sólo los
 * caracteres («10203045»), los separadores se dibujan al escribir, lo que no entra en la ranura
 * no entra, y el cursor se queda donde estaba. Pegar con cualquier espaciado cae en su lugar.
 * `#` dígito, `A` letra, `*` cualquiera de los dos.
 */
export const Identificadores: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cuenta = canvas.getByLabelText("Cuenta bancaria", { selector: "input" });
    await userEvent.type(cuenta, "1a0-5012345678");
    await expect(cuenta).toHaveValue("1050-1234567-8");
    const iban = canvas.getByLabelText("IBAN", { selector: "input" });
    await userEvent.click(iban);
    await userEvent.paste("es91 2100 0418 4502 0005 1332");
    await expect(iban).toHaveValue("ES91 2100 0418 4502 0005 1332");
  },
  render: function Render() {
    const [nit, setNit] = useState("10203045");
    const [cuenta, setCuenta] = useState("");
    const [iban, setIban] = useState("");
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="NIT">
            <PatternInput value={nit} onChange={setNit} pattern="#######-#" />
          </Field>
          <Field
            label="Cuenta bancaria"
            error={
              cuenta === "" || isPatternComplete(cuenta, "####-#######-#")
                ? undefined
                : "Faltan dígitos: son 12."
            }
          >
            <PatternInput value={cuenta} onChange={setCuenta} pattern="####-#######-#" />
          </Field>
          <Field label="IBAN">
            <PatternInput
              value={iban}
              onChange={setIban}
              pattern="AA## #### #### #### #### ####"
            />
          </Field>
          <Field label="NIT (lectura)" mode="read">
            <PatternInput value={nit} pattern="#######-#" />
          </Field>
        </div>
      </Card>
    );
  },
};

/**
 * **Código de verificación.** Seis casillas dibujadas sobre UN solo campo: así se pega el código
 * entero, el teléfono lo completa solo desde el SMS (`one-time-code`) y un lector de pantalla
 * oye un campo con su nombre, no seis sin nombre.
 */
export const CodigoDeVerificacion: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const codigo = canvas.getByLabelText("Código que te enviamos", { selector: "input" });
    await userEvent.click(codigo);
    await userEvent.paste("482 913");
    await expect(codigo).toHaveValue("482913");
    await expect(canvas.getByTestId("codigo")).toHaveTextContent("482913");
  },
  render: function Render() {
    const [codigo, setCodigo] = useState("");
    return (
      <Card>
        <Field label="Código que te enviamos" hint="Llega por SMS en menos de un minuto.">
          <CodeInput value={codigo} onChange={setCodigo} />
        </Field>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="codigo" className="font-mono text-ink">
            {JSON.stringify(codigo)}
          </code>
        </p>
      </Card>
    );
  },
};

/**
 * **Color.** El hex se escribe o se pega (con o sin `#`), y la muestra se nombra con el NOMBRE
 * del color para un lector de pantalla. La paleta es la de la aplicación —`swatches`—, se
 * recorre con las flechas. En lectura: la muestra y el hex.
 */
export const Colores: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hex = canvas.getByLabelText("Color de la etapa", { selector: "input" });
    await userEvent.clear(hex);
    await userEvent.type(hex, "2e7d32");
    await userEvent.tab();
    await expect(canvas.getByTestId("color")).toHaveTextContent("#2E7D32");
  },
  render: function Render() {
    const [color, setColor] = useState("#1F6FEB");
    return (
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Color de la etapa">
            <ColorInput
              value={color}
              onChange={setColor}
              swatches={["#1F6FEB", "#2E7D32", "#B26A00", "#C62828", "#6A1B9A", "#455A64"]}
            />
          </Field>
          <Field label="Color (lectura)" mode="read">
            <ColorInput value={color} />
          </Field>
        </div>
        <p className="mt-4 text-micro text-muted">
          lo que recibe la aplicación:{" "}
          <code data-testid="color" className="font-mono text-ink">
            {JSON.stringify(color)}
          </code>
        </p>
      </Card>
    );
  },
};

/** **Un nombre largo se lee entero.** Al lado del control la columna es angosta, y el nombre se
 *  cortaba: «Conocimiento de emba…» es un campo que nadie puede nombrar. Baja de línea. */
export const NombreLargo: Story = {
  render: () => (
    <div className="flex max-w-xl flex-col gap-3">
      <Field label="Conocimiento de embarque marítimo" layout="inline" required>
        <TextInput value="" onChange={() => {}} />
      </Field>
      <DataField
        label="Conocimiento de embarque marítimo"
        layout="inline"
        value="MAEU-5521"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const names = within(canvasElement).getAllByText(/Conocimiento de embarque marítimo/);
    await expect(names).toHaveLength(2);
    for (const name of names)
      await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth + 1);
  },
};

const NADA_ESCRITO = {
  nombre: "",
  notas: "",
  telefono: "",
  clave: "",
  nit: "",
  tarjeta: "",
  codigo: "",
  busqueda: "",
  cuotas: null as number | null,
  dias: null as number | null,
};

/** Un formulario en una página que escribe el servidor: una inscripción, un ingreso. */
function FormularioDeUnPortal() {
  const [datos, setDatos] = useState(NADA_ESCRITO);
  const escribir =
    <Campo extends keyof typeof NADA_ESCRITO>(campo: Campo) =>
    (valor: (typeof NADA_ESCRITO)[Campo]) =>
      setDatos((antes) => ({ ...antes, [campo]: valor }));
  return (
    <Card>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre completo">
          <TextInput value={datos.nombre} onChange={escribir("nombre")} />
        </Field>
        <Field label="Teléfono">
          <PhoneInput value={datos.telefono} onChange={escribir("telefono")} />
        </Field>
        <Field label="Contraseña">
          <PasswordInput value={datos.clave} onChange={escribir("clave")} />
        </Field>
        <Field label="NIT">
          <PatternInput value={datos.nit} onChange={escribir("nit")} pattern="###-#######" />
        </Field>
        <Field label="Tarjeta">
          <CardNumberInput value={datos.tarjeta} onChange={escribir("tarjeta")} />
        </Field>
        <Field label="Código">
          <CodeInput value={datos.codigo} onChange={escribir("codigo")} />
        </Field>
        <Field label="Cuotas">
          <NumberInput value={datos.cuotas} onChange={escribir("cuotas")} />
        </Field>
        <Field label="Días">
          <NumberInput value={datos.dias} onChange={escribir("dias")} />
        </Field>
        <Field label="Notas">
          <TextArea value={datos.notas} onChange={escribir("notas")} />
        </Field>
        <SearchField
          value={datos.busqueda}
          onChange={escribir("busqueda")}
          placeholder="Buscar un curso…"
        />
      </div>
      <p className="mt-4 text-micro text-muted">
        lo que sabe la aplicación:{" "}
        <code data-testid="datos" className="font-mono break-all text-ink">
          {JSON.stringify(datos)}
        </code>
      </p>
    </Card>
  );
}

/**
 * **Escribir antes de que la página despierte.** Lo que dibuja un servidor —un portal, un
 * ingreso— se ve antes de que responda: en un teléfono con mala señal pasan varios segundos, y
 * quien llegó ya está escribiendo su nombre, o el navegador ya puso el usuario guardado. Al
 * despertar, cada caja cuenta lo que tiene escrito: nada se borra, el formulario lo sabe, y
 * quien sigue escribiendo —los días— sigue donde estaba.
 */
export const AntesDeQueDespierte: Story = {
  name: "Escribir antes de que la página despierte",
  render: () => <div data-testid="portal" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const portal = canvas.getByTestId("portal");
    const ESCRITO = {
      "Nombre completo": "Ana Rojas",
      Teléfono: "70011122",
      Contraseña: "una clave",
      NIT: "1020304050",
      Tarjeta: "4242424242424242",
      Código: "482913",
      Cuotas: "35",
      Días: "12",
      Notas: "Llega\ntarde",
      "Buscar un curso": "auditoría",
    };
    const escribir = () => {
      for (const [nombre, texto] of Object.entries(ESCRITO))
        canvas.getByLabelText<HTMLInputElement>(nombre).value = texto;
      canvas.getByLabelText("Días").focus();
      return true;
    };
    await onSlowPage(portal, <FormularioDeUnPortal />, escribir, async () => {
      await waitFor(() =>
        expect(JSON.parse(canvas.getByTestId("datos").textContent ?? "")).toEqual({
          nombre: "Ana Rojas",
          telefono: "70011122",
          clave: "una clave",
          nit: "1020304050",
          tarjeta: "4242424242424242",
          codigo: "482913",
          cuotas: 35,
          dias: null,
          notas: "Llega\ntarde",
          busqueda: "auditoría",
        }),
      );
      await expect(canvas.getByLabelText("Nombre completo")).toHaveValue("Ana Rojas");
      await expect(canvas.getByLabelText("NIT")).toHaveValue("102-0304050");
      await expect(canvas.getByLabelText("Notas")).toHaveValue("Llega\ntarde");

      await userEvent.keyboard("0");
      await expect(canvas.getByLabelText("Días")).toHaveValue("120");
      await userEvent.tab();
      await expect(canvas.getByTestId("datos")).toHaveTextContent('"dias":120');
    });
    portal.textContent = "Todo lo escrito sigue ahí.";
  },
};
