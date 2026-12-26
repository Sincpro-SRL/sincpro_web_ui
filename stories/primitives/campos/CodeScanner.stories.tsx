import {
  Button,
  Checkbox,
  CodeScanner,
  DataTable,
  Dialog,
  type ScanAnswer,
  Tag,
  useScanner,
} from "@sincpro/web-ui";
import { barcodeOf } from "@sincpro/web-ui/primitives/value/barcodes";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { camaraDePrueba } from "../../support/camara";

/**
 * Leer códigos, de las dos formas que hay en un almacén o en una caja:
 *
 * - **Con un lector**, que escribe el código y aprieta Enter. `useScanner(alLeer)` lo oye aunque
 *   nada tenga el foco, y lo distingue de una persona por la velocidad. Un campo donde se está
 *   escribiendo se queda con lo que se escribe.
 * - **Con la cámara** (`CodeScanner`), uno detrás de otro. `onScan` contesta qué era —«Cemento
 *   gris · 3 de 10», «No está en este pedido»— y se dice con una marca, un sonido y una
 *   vibración: quien lee códigos mira la caja y no la pantalla.
 *
 * El navegador lee códigos en Android y en Mac. Para los demás, `reader` recibe el lector que la
 * aplicación traiga (`zxing-wasm`, por ejemplo). Sin ninguno la cámara no se abre, y el código se
 * escribe: eso se puede siempre.
 */
const meta = {
  title: "2 · Primitivas/Campos/Leer códigos",
  component: CodeScanner,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CodeScanner>;
export default meta;
type Story = StoryObj<typeof meta>;

type Linea = { id: string; nombre: string; pedido: number; listo: number };
const PEDIDO: Linea[] = [
  { id: "4006381333931", nombre: "Cemento gris 50 kg", pedido: 2, listo: 0 },
  { id: "7791234567898", nombre: "Fierro corrugado 12 mm", pedido: 1, listo: 0 },
];

function usePedido() {
  const [lineas, setLineas] = useState(PEDIDO);
  const actual = useRef(PEDIDO);
  const leer = (codigo: string): ScanAnswer => {
    const linea = actual.current.find((una) => una.id === codigo);
    if (linea === undefined) return { text: "No está en este pedido", ok: false };
    if (linea.listo === linea.pedido) {
      return { text: `${linea.nombre}: ya están los ${linea.pedido}`, ok: false };
    }
    actual.current = actual.current.map((una) =>
      una === linea ? { ...una, listo: una.listo + 1 } : una,
    );
    setLineas(actual.current);
    return { text: `${linea.nombre} · ${linea.listo + 1} de ${linea.pedido}` };
  };
  return { lineas, leer };
}

function Lineas({ lineas }: { lineas: readonly Linea[] }) {
  return (
    <DataTable
      data={[...lineas]}
      getRowId={(una) => una.id}
      columns={[
        { id: "nombre", header: "Artículo", value: (una) => una.nombre },
        {
          id: "listo",
          header: "Listo",
          numeric: true,
          value: (una) => una.listo,
          cell: (una) => (
            <Tag tone={una.listo === una.pedido ? "good" : "neutral"}>
              {`${una.listo} de ${una.pedido}`}
            </Tag>
          ),
        },
      ]}
    />
  );
}

/** Lo que hace un lector: cada tecla a cinco milisegundos de la anterior, y Enter. */
function lector(codigo: string) {
  const destino = document.activeElement ?? document.body;
  let cada = performance.now();
  for (const key of [...codigo, "Enter"]) {
    const tecla = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    Object.defineProperty(tecla, "timeStamp", { value: (cada += 5) });
    const libre = destino.dispatchEvent(tecla);
    /* El navegador apretaría el botón que tiene el foco. */
    if (key === "Enter" && libre && destino instanceof HTMLButtonElement) destino.click();
  }
}

/** **Con el lector, sin nada enfocado.** Suma al pedido lo que se lee, y el Enter del lector no
 *  aprieta el botón que haya quedado con el foco. */
export const ConUnLector: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const { lineas, leer } = usePedido();
    const [dicho, setDicho] = useState<ScanAnswer | null>(null);
    const [cerrado, setCerrado] = useState(false);
    useScanner((codigo) => setDicho(leer(codigo)), { enabled: !cerrado });
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <Lineas lineas={lineas} />
        <p role="status" className={`text-body ${dicho?.ok === false ? "text-bad" : ""}`}>
          {cerrado ? "Pedido cerrado" : (dicho?.text ?? "Listo para leer")}
        </p>
        <div>
          <Button onClick={() => setCerrado(true)}>Cerrar el pedido</Button>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    lector("4006381333931");
    await expect(await canvas.findByText("Cemento gris 50 kg · 1 de 2")).toBeVisible();

    const cerrar = canvas.getByRole("button", { name: "Cerrar el pedido" });
    cerrar.focus();
    lector("4006381333931");
    await expect(await canvas.findByText("Cemento gris 50 kg · 2 de 2")).toBeVisible();
    await expect(canvas.getByText("2 de 2")).toBeVisible();
    lector("0000000000000");
    await expect(await canvas.findByText("No está en este pedido")).toBeVisible();

    /* Enter de una persona sigue siendo suyo. */
    cerrar.focus();
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByText("Pedido cerrado")).toBeVisible();
    lector("7791234567898");
    await expect(canvas.getByText("0 de 1")).toBeVisible();
  },
};

/** Lo que la cámara de prueba tiene delante. */
let delante: string | null = null;

function mostrar(pincel: CanvasRenderingContext2D) {
  pincel.setTransform(1, 0, 0, 1, 0, 0);
  pincel.fillStyle = "white";
  pincel.fillRect(0, 0, 640, 360);
  const codigo = delante === null ? null : barcodeOf(delante);
  if (codigo === null) return;
  pincel.fillStyle = "black";
  const ancho = 4;
  const desde = (640 - codigo.modules.length * ancho) / 2;
  codigo.modules.forEach((barra, at) => {
    if (barra) pincel.fillRect(desde + at * ancho, 100, ancho, 160);
  });
}

/** Cuántas veces miró el lector, y cuánto tarda en cada una. */
let miradas = 0;
let demora = 0;
/** El navegador de las pruebas puede no traer lector: este dice lo que hay delante. */
async function mirar() {
  const hay = delante;
  if (demora > 0) await new Promise((listo) => setTimeout(listo, demora));
  miradas += 1;
  return hay;
}
/** Espera a que haya mirado tantas veces más: el reloj solo no dice si llegó a mirar. */
async function otrasMiradas(cuantas: number) {
  const desde = miradas;
  await waitFor(() => expect(miradas - desde).toBeGreaterThan(cuantas), { timeout: 10_000 });
}

const conCamara = () => {
  delante = null;
  demora = 0;
  return camaraDePrueba("da", { ancho: 640, alto: 360, dibujar: mostrar }).devolver;
};

/** **Con la cámara, uno detrás de otro.** El mismo código cuenta una vez hasta que sale de la
 *  imagen. Una etiqueta rota se escribe abajo. */
export const ConLaCamara: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const { lineas, leer } = usePedido();
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <CodeScanner onScan={leer} reader={mirar} />
        <Lineas lineas={lineas} />
      </div>
    );
  },
  beforeEach: conCamara,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("Poné el código dentro del recuadro."),
    ).toBeVisible();

    delante = "4006381333931";
    await expect(await canvas.findByText("Cemento gris 50 kg · 1 de 2")).toBeVisible();
    /* Sigue delante: no es otra caja. */
    await otrasMiradas(10);
    await expect(canvas.getByText("1 de 2")).toBeVisible();
    delante = null;
    await otrasMiradas(10);
    delante = "4006381333931";
    await expect(await canvas.findByText("Cemento gris 50 kg · 2 de 2")).toBeVisible();

    delante = "4012345678901";
    await waitFor(() =>
      expect(canvas.getByText("No está en este pedido").parentElement).toHaveTextContent(
        "4012345678901",
      ),
    );
    delante = null;

    /* La etiqueta rota. */
    const caja = canvas.getByRole("textbox", { name: "Código" });
    await userEvent.type(caja, "7791234567898{Enter}");
    await expect(await canvas.findByText("Fierro corrugado 12 mm · 1 de 1")).toBeVisible();
    await expect(caja).toHaveValue("");
  },
};

/**
 * **Un teléfono que se detiene un segundo** no cuenta dos veces la caja que tiene delante. Se fue
 * cuando se miró y no estaba; antes alcanzaba con no haber mirado.
 */
export const ElTelefonoSeDemora: Story = {
  tags: ["!screen"],
  args: { onScan: () => {} },
  render: ConLaCamara.render,
  beforeEach: conCamara,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText("Poné el código dentro del recuadro.");
    demora = 1000;
    delante = "4006381333931";
    await expect(await canvas.findByText("Cemento gris 50 kg · 1 de 2")).toBeVisible();
    await otrasMiradas(3);
    await expect(canvas.getByText("1 de 2")).toBeVisible();
    /* Otra vez rápido: se la saca, vuelve, y es la segunda. */
    demora = 0;
    delante = null;
    await otrasMiradas(10);
    delante = "4006381333931";
    await expect(await canvas.findByText("Cemento gris 50 kg · 2 de 2")).toBeVisible();
  },
};

/** **Sin permiso para la cámara**: se dice, y se puede escribir el código. */
export const SinCamara: Story = {
  args: { onScan: () => {} },
  render: () => (
    <div className="max-w-xl">
      <CodeScanner
        reader={async () => null}
        onScan={async (codigo) => ({ text: `Encontrado: ${codigo}` })}
      />
    </div>
  ),
  beforeEach: () => camaraDePrueba("niega").devolver,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("No se pudo abrir la cámara")).toBeVisible();
    await userEvent.type(canvas.getByRole("textbox", { name: "Código" }), "A-01");
    await userEvent.click(canvas.getByRole("button", { name: "Agregar" }));
    await expect(await canvas.findByText("Encontrado: A-01")).toBeVisible();
  },
};

/** **Una caja con dos etiquetas**, la del producto y la del lote: la cámara ve una y otra por
 *  turnos. Cada una cuenta una sola vez mientras la caja está delante. */
export const DosEtiquetasEnUnaCaja: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const [leidos, setLeidos] = useState<readonly string[]>([]);
    const vuelta = useRef(0);
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <CodeScanner
          onScan={(codigo) => setLeidos((antes) => [...antes, codigo])}
          reader={async () => ["7791234567898", "LOTE-26-01"][(vuelta.current += 1) % 2]!}
        />
        <output aria-label="Leídos">{leidos.join(" ")}</output>
      </div>
    );
  },
  beforeEach: () => camaraDePrueba("da").devolver,
  play: async ({ canvasElement }) => {
    const leidos = within(canvasElement).getByLabelText("Leídos");
    await waitFor(() => expect(leidos).toHaveTextContent("LOTE-26-01 7791234567898"));
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await expect(leidos).toHaveTextContent(/^LOTE-26-01 7791234567898$/);
  },
};

/** **Mientras se busca qué es**, el código no está ni bien ni mal; y si la búsqueda falla se dice,
 *  y se puede leer el siguiente. */
export const MientrasSeBusca: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const [contestar, setContestar] = useState<(() => void) | null>(null);
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <CodeScanner
          onScan={(codigo) => {
            if (codigo === "ROTO") throw new Error("sin conexión");
            return new Promise((resolve) =>
              setContestar(
                () => () => resolve({ text: "No está en este pedido", ok: false }),
              ),
            );
          }}
        />
        <div>
          <Button onClick={() => contestar?.()}>Que conteste el servidor</Button>
        </div>
      </div>
    );
  },
  beforeEach: () => camaraDePrueba("niega").devolver,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    lector("7791234567898");
    const buscando = await canvas.findByText("Buscando 7791234567898…");
    await expect(buscando).toHaveClass("text-muted");
    await userEvent.click(canvas.getByRole("button", { name: "Que conteste el servidor" }));
    await expect(await canvas.findByText("No está en este pedido")).toBeVisible();
    lector("ROTO");
    await expect(await canvas.findByText(/^No se pudo buscar este código/)).toBeVisible();
  },
};

/** **Un navegador que no lee códigos** —Safari, Firefox—, y la aplicación no trajo quien los lea:
 *  la cámara no se prende para nada. Se dice, y se escribe. */
export const SinQuienLosLea: Story = {
  args: { onScan: () => {} },
  render: () => (
    <div className="max-w-xl">
      <CodeScanner onScan={(codigo) => ({ text: `Encontrado: ${codigo}` })} />
    </div>
  ),
  beforeEach: () => {
    const lugar = globalThis as { BarcodeDetector?: unknown };
    const propio = lugar.BarcodeDetector;
    lugar.BarcodeDetector = undefined;
    const camara = camaraDePrueba("da");
    pedidas = camara.pistas;
    return () => {
      camara.devolver();
      lugar.BarcodeDetector = propio;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(/^Este navegador no lee códigos con la cámara/),
    ).toBeVisible();
    await expect(canvas.queryByLabelText("Lo que ve la cámara")).toBeNull();
    await expect(pedidas).toHaveLength(0);
    await userEvent.type(canvas.getByRole("textbox", { name: "Código" }), "A-01{Enter}");
    await expect(await canvas.findByText("Encontrado: A-01")).toBeVisible();
  },
};
let pedidas: readonly MediaStreamTrack[] = [];

/** **Una lista que lee, y encima una ventana que también**: el código es de la de adelante. Al
 *  cerrarla vuelve a oír la lista, y marcar una fila no le quita el lector. */
export const UnaVentanaEncima: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const [enLaLista, setEnLaLista] = useState<readonly string[]>([]);
    const [enLaVentana, setEnLaVentana] = useState<readonly string[]>([]);
    const [abierta, setAbierta] = useState(false);
    useScanner((codigo) => setEnLaLista((antes) => [...antes, codigo]));
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <Checkbox label="Cemento gris 50 kg" checked={false} onChange={() => {}} />
        <output aria-label="En la lista">{enLaLista.join(" ")}</output>
        <output aria-label="En la ventana">{enLaVentana.join(" ")}</output>
        <div>
          <Button onClick={() => setAbierta(true)}>Recibir</Button>
        </div>
        <Dialog open={abierta} onClose={() => setAbierta(false)} title="Recibir">
          <CodeScanner
            onScan={(codigo) => setEnLaVentana((antes) => [...antes, codigo])}
            reader={async () => null}
          />
        </Dialog>
      </div>
    );
  },
  beforeEach: () => camaraDePrueba("niega").devolver,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("checkbox", { name: "Cemento gris 50 kg" }));
    lector("AAAA-1");
    await waitFor(() =>
      expect(canvas.getByLabelText("En la lista")).toHaveTextContent("AAAA-1"),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Recibir" }));
    const ventana = await within(document.body).findByRole("dialog");
    lector("BBBB-2");
    await waitFor(() =>
      expect(canvasElement.querySelector("[aria-label='En la ventana']")).toHaveTextContent(
        "BBBB-2",
      ),
    );
    await expect(canvasElement.querySelector("[aria-label='En la lista']")).toHaveTextContent(
      /^AAAA-1$/,
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(ventana).not.toBeInTheDocument());
    lector("CCCC-3");
    await waitFor(() =>
      expect(canvas.getByLabelText("En la lista")).toHaveTextContent("AAAA-1 CCCC-3"),
    );
  },
};

/** **Dentro del formulario de un registro**: Enter es del código, y no guarda el registro. */
export const DentroDeUnFormulario: Story = {
  name: "Dentro de un formulario",
  tags: ["!screen"],
  args: { onScan: () => {} },
  render: function Render() {
    const [abierta, setAbierta] = useState(false);
    const [guardado, setGuardado] = useState(0);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setGuardado((veces) => veces + 1);
        }}
      >
        <output aria-label="Guardado">{guardado}</output>
        <Button onClick={() => setAbierta(true)}>Leer códigos</Button>
        <Dialog open={abierta} onClose={() => setAbierta(false)} title="Leer códigos">
          <CodeScanner
            reader={async () => null}
            onScan={(codigo) => ({ text: `Encontrado: ${codigo}` })}
          />
        </Dialog>
      </form>
    );
  },
  beforeEach: () => camaraDePrueba("niega").devolver,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Leer códigos" }),
    );
    const ventana = within(await within(document.body).findByRole("dialog"));
    await userEvent.type(
      await ventana.findByRole("textbox", { name: "Código" }),
      "A-01{Enter}",
    );
    await waitFor(() => expect(ventana.getByText("Encontrado: A-01")).toBeVisible());
    await expect(ventana.getByRole("textbox", { name: "Código" })).toHaveValue("");
    await expect(canvasElement.querySelector("[aria-label='Guardado']")).toHaveTextContent(
      "0",
    );
  },
};
