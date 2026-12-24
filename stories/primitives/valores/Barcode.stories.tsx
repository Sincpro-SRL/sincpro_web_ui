import { Barcode, Button, printElement } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { expect, within } from "storybook/test";

/**
 * El código de barras de un producto, un lote, un estante, un documento. **Cuál es sale del
 * valor**: un EAN o un UPC con su dígito verificador correcto se dibuja como tal; cualquier otro
 * texto, como Code 128. Los dos los lee cualquier lector. Lo que ningún código puede llevar —un
 * acento, una «ñ»— se escribe y no se dibuja mal.
 *
 * Es negro sobre blanco en los dos temas, con su margen. `isEan` y `checkDigit` sirven para
 * revisar el código al cargar un producto. Para un enlace o un pago está `QrCode`.
 */
const meta = {
  title: "2 · Primitivas/Valores/Código de barras",
  component: Barcode,
  parameters: { layout: "padded" },
} satisfies Meta<typeof Barcode>;
export default meta;
type Story = StoryObj<typeof meta>;

type Detector = new (options: { formats: string[] }) => {
  detect: (source: ImageBitmapSource) => Promise<{ rawValue: string; format: string }[]>;
};

/** Lo que un lector de verdad lee del dibujo; `null` donde el navegador no trae uno. */
async function leido(svg: SVGSVGElement): Promise<string | null> {
  const Lector = (globalThis as { BarcodeDetector?: Detector }).BarcodeDetector;
  if (Lector === undefined) return null;
  const [, , ancho] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho! * 4;
  lienzo.height = 160;
  const pincel = lienzo.getContext("2d")!;
  pincel.fillStyle = "white";
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.fillStyle = "black";
  pincel.setTransform(4, 0, 0, 160, 0, 0);
  pincel.fill(new Path2D(svg.querySelector("path")!.getAttribute("d")!));
  const [uno] = await new Lector({ formats: ["ean_13", "ean_8", "code_128"] }).detect(lienzo);
  return uno?.rawValue ?? "";
}

/** Un producto, un lote, un estante y un documento. */
export const LoQueLleva: Story = {
  args: { value: "4006381333931" },
  render: () => (
    <dl className="grid max-w-xl grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 text-meta">
      {[
        ["Producto", "4006381333931"],
        ["Producto chico", "73513537"],
        ["Lote", "L20260115-07"],
        ["Estante", "CEN/A-01-03"],
        ["Documento", "FAC/2026/0115"],
        ["Sin código posible", "PAÑOL"],
      ].map(([nombre, valor]) => (
        <div key={valor} className="contents">
          <dt className="text-muted">{nombre}</dt>
          <dd>
            <Barcode value={valor!} />
          </dd>
        </div>
      ))}
    </dl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const valor of [
      "4006381333931",
      "73513537",
      "L20260115-07",
      "CEN/A-01-03",
      "FAC/2026/0115",
    ]) {
      const dibujo = canvas.getByRole("img", { name: valor });
      const lectura = await leido(dibujo as unknown as SVGSVGElement);
      if (lectura !== null) await expect(lectura).toBe(valor);
      /* Two whole pixels a bar: with one and a half, half of them come out narrower. */
      const modulos = (dibujo as unknown as SVGSVGElement).viewBox.baseVal.width;
      await expect(dibujo.getBoundingClientRect().width / modulos).toBe(2);
    }
    await expect(canvas.queryByRole("img", { name: "PAÑOL" })).toBeNull();
    await expect(canvas.getByText("PAÑOL")).toBeVisible();
  },
};

/** **Etiquetas.** Una hoja de etiquetas es una grilla de la aplicación, con sus medidas, y
 *  `printElement` imprime solo la hoja. */
export const HojaDeEtiquetas: Story = {
  args: { value: "4006381333931" },
  render: function Render() {
    const hoja = useRef<HTMLDivElement>(null);
    return (
      <div className="flex max-w-2xl flex-col gap-3">
        <div>
          <Button
            role="primary"
            onClick={() => printElement(hoja.current!, { title: "Etiquetas pasillo A" })}
          >
            Imprimir etiquetas
          </Button>
        </div>
        <div ref={hoja}>
          <ul className="grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }, (_, i) => (
              <li
                key={i}
                className="flex min-w-0 flex-col items-center gap-1 rounded-control border border-line px-2 py-3"
              >
                <span className="text-lead font-semibold">Estante A-{i + 1}</span>
                <Barcode value={`CEN/A-${i + 1}`} size="sm" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    /* Entra en su etiqueta, por angosta que sea. */
    for (const etiqueta of within(canvasElement).getAllByRole("listitem")) {
      await expect(etiqueta.scrollWidth).toBeLessThanOrEqual(etiqueta.clientWidth);
    }
  },
};
