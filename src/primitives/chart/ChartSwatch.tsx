/** A swatch: identity rides the mark beside the text, never the text's colour. */
export function ChartSwatch({ color, line = false }: { color: string; line?: boolean }) {
  return (
    <span
      aria-hidden
      className={`shrink-0 ${line ? "h-0.5 w-3 rounded-pill" : "size-2.5 rounded-mark"}`}
      style={{ background: color }}
    />
  );
}
