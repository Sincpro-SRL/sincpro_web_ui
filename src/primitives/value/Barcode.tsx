import { barcodeOf } from "@sincpro/web-ui/primitives/value/barcodes";

/** The modules of white a scanner needs at each side to find where the code starts: an EAN-13 asks
 *  for the most, eleven at its left. */
const QUIET = 11;
/** One bar's width: two whole pixels, so on a screen every bar is as wide as it says. With less,
 *  some were rounded to one and others to two, and a phone did not read it. */
const MODULE_REM = 0.125;

const HEIGHT = {
  /* A row of a list that is printed to be scanned: a picking sheet. */
  sm: "h-8",
  /* A label. */
  md: "h-14",
  /* What is read from a forklift. */
  lg: "h-24",
} as const;

export type BarcodeProps = {
  /** What it carries: a product's EAN, a lot, a location, a document's number. */
  value: string;
  size?: keyof typeof HEIGHT;
  /** Whether the code is written under the bars. Leave it on: a damaged label is typed. */
  text?: boolean;
};

/**
 * A barcode — the label of a product, a lot, a shelf; the document that is scanned to open it.
 *
 * Context: a warehouse prints its own, and an application reached for a font or a service that
 * sends an image. It is drawn here as one path that stays sharp at any size, dark on white in
 * both themes — a scanner refuses the opposite — and with its quiet zone. WHICH code it is comes
 * from the value: a product's EAN is drawn as one, anything else as Code 128. What no barcode can
 * carry is written, never drawn wrong. For a link or a payment, `QrCode`.
 *
 * Its width follows what it carries; put it in a box and it takes no more than the box.
 */
export function Barcode({ value, size = "md", text = true }: BarcodeProps) {
  const code = barcodeOf(value);
  if (code === null) {
    return (
      <span data-ui="barcode" className="font-mono text-meta text-ink">
        {value}
      </span>
    );
  }
  const width = code.modules.length + QUIET * 2;
  return (
    <figure
      data-ui="barcode"
      data-kind={code.kind}
      className="inline-flex max-w-full flex-col items-stretch overflow-clip rounded-mark bg-qr-paper pt-1.5"
    >
      <svg
        role="img"
        aria-label={code.text}
        viewBox={`0 0 ${width} 1`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ width: `${width * MODULE_REM}rem` }}
        className={`max-w-full ${HEIGHT[size]}`}
      >
        <path
          className="fill-qr-ink"
          d={code.modules.map((bar, at) => (bar ? `M${at + QUIET} 0h1v1h-1z` : "")).join("")}
        />
      </svg>
      {text ? (
        <figcaption
          aria-hidden
          className="pb-0.5 text-center font-mono text-micro tracking-wide text-qr-ink"
        >
          {code.text}
        </figcaption>
      ) : null}
    </figure>
  );
}
