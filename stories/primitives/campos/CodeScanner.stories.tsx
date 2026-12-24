import {
  Button,
  CodeScanner,
  DataTable,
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
 * aplicación traiga (`zxing-wasm`, por ejemplo); y siempre se puede escribir.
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

/** **Con la cámara, uno detrás de otro.** El mismo código cuenta una vez hasta que sale de la
 *  imagen. Una etiqueta rota se escribe abajo. */
export const ConLaCamara: Story = {
  args: { onScan: () => {} },
  render: function Render() {
    const { lineas, leer } = usePedido();
    return (
      <div className="flex max-w-xl flex-col gap-3">
        {/* El navegador de las pruebas puede no traer lector: este dice lo que hay delante. */}
        <CodeScanner onScan={leer} reader={async () => delante} />
        <Lineas lineas={lineas} />
      </div>
    );
  },
  beforeEach: () => {
    delante = null;
    const camara = camaraDePrueba("da", { ancho: 640, alto: 360, dibujar: mostrar });
    return camara.devolver;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("Poné el código dentro del recuadro."),
    ).toBeVisible();

    delante = "4006381333931";
    await expect(await canvas.findByText("Cemento gris 50 kg · 1 de 2")).toBeVisible();
    /* Sigue delante: no es otra caja. */
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await expect(canvas.getByText("1 de 2")).toBeVisible();
    delante = null;
    await new Promise((resolve) => setTimeout(resolve, 1100));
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

/** **Sin permiso para la cámara**: se dice, y se puede escribir el código. */
export const SinCamara: Story = {
  args: { onScan: () => {} },
  render: () => (
    <div className="max-w-xl">
      <CodeScanner onScan={async (codigo) => ({ text: `Encontrado: ${codigo}` })} />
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
