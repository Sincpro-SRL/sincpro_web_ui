"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { pathKey } from "@sincpro/web-ui/foundations/grouping";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import {
  axisLabels,
  axisSpans,
  keyStarts,
  type Pivot,
  type PivotCell,
  type PivotKey,
  type PivotMeasure,
} from "@sincpro/web-ui/foundations/pivot";
import { useScrollBox } from "@sincpro/web-ui/foundations/sticky";
import { stickyTop } from "@sincpro/web-ui/foundations/stickyStyle";
import { currentCopyLocale } from "@sincpro/web-ui/foundations/uiCopy";

/* ==================================================================== *
 *  PIVOT TABLE — the grid of two axes.
 *
 *  It is the system's fourth table, and what sets it apart from the other three is
 *  not cosmetic:
 *
 *      DataTable    N records COMPARABLE with one another. They are sorted, chosen,
 *                   grouped. Every row is a thing of the same kind.
 *      ReportTable  a HIERARCHY that ends in totals, downwards.
 *      SheetTable   a grid of raw data, virtualised by index.
 *      PivotTable   two questions at once. A row is NOT a record: it is a heap, and
 *                   so is a column. What is read is at the CROSSING — which is why
 *                   there is nothing here to sort or to choose.
 *
 *  ── How it is read, and why it is drawn this way ────────────────────
 *
 *  The header is the horizontal axis's hierarchy lying down: one line per level,
 *  each label covering the columns that hang from it. The area on the left is the
 *  vertical axis's, one column per level, and the value is written only when it
 *  changes — repeating «sintético» over its twelve months turns the cut that was
 *  asked for into a column of noise.
 *
 *  **The first column stays stuck.** A number without its label, twenty columns to
 *  the right, is a loose number. The inner levels leave with the scroll: where each
 *  would start depends on the width of the one before, and that is a measure that
 *  changes with the data.
 *
 *  ── A hole is EMPTY, and a zero is drawn ────────────────────────────
 *
 *  A pivot is mostly holes: twelve origins by twenty-four months are 288 cells, and
 *  forty with rows. A crossing without rows is left blank —nothing, not even a dot—
 *  because what is there is nothing. The dot is kept for the other case, which is
 *  different: there are rows, but that measure has no answer over them.
 *
 *  ── The edge's totals are not added up here ─────────────────────────
 *
 *  They come folded from the base, or they do not come. An average of averages is not
 *  an average, so adding up the row just drawn would give an edge that looks like a
 *  total and lies as soon as the measure is not a sum. Without margins there is no
 *  band: the contract is in `foundations/pivot.ts`.
 * ==================================================================== */

/** The id of the implicit measure: the count. It starts with the separator of paths, a
 *  character nobody writes, so it cannot clash with the id of a declared measure. */
const COUNT = "\u0000count";

/** A zero is muted and a negative is painted. In a grid with more zeros than numbers,
 *  drawing them with the same ink forces reading the 288 cells to find the forty that say
 *  something. */
function Amount({
  value,
  format,
}: {
  value: number | null;
  format?: (value: number) => string;
}) {
  if (value === null) return <span className="text-line-strong">·</span>;
  return (
    <span className={value === 0 ? "text-muted" : value < 0 ? "text-bad" : "text-ink"}>
      {format === undefined
        ? numberFormat(currentCopyLocale(), { maximumFractionDigits: 2 }).format(value)
        : format(value)}
    </span>
  );
}

/**
 * The numbers of a crossing, one per measure.
 *
 * It is the block repeated under every key of the horizontal axis and in the two bands of
 * the edge as well, so it is one function and not written three times — which is how a total
 * ends up drawn differently from the crossing it sums up.
 */
function Values({
  cell,
  measures,
  compact,
  strong = false,
  onOpen,
  openLabel,
  rule = "border-b border-line",
}: {
  cell: PivotCell | undefined;
  measures: readonly PivotMeasure[];
  compact: boolean;
  /** The edge. It is stronger because it closes what is beside it. */
  strong?: boolean;
  onOpen?: (measure: PivotMeasure) => void;
  openLabel?: string;
  /** The hairline of this cell. The row wash cannot live on the `<tr>`. */
  rule?: string;
}) {
  const pad = compact ? "px-2 py-1" : "px-3 py-1.5";
  return measures.map((measure) => {
    const value =
      cell === undefined
        ? null
        : measure.id === COUNT
          ? cell.count
          : (cell.values[measure.id] ?? null);
    const amount = <Amount value={value} format={measure.format} />;
    return (
      <td
        key={measure.id}
        className={`relative overflow-hidden border-l border-line text-right text-meta tabular-nums whitespace-nowrap last:rounded-r-control ${pad} ${rule} ${
          strong ? "bg-ink/6 font-semibold" : ""
        }`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 group-hover/row:bg-ink/4"
        />
        {/* A crossing without rows is left blank. It is the only cell of the system that
            draws nothing, and it is on purpose. */}
        <span className="relative">
          {cell === undefined ? null : onOpen === undefined || value === null ? (
            amount
          ) : (
            /* Named by what it SHOWS, with the verb read first: an `aria-label` hid the
               figure from whoever reads the page by voice (WCAG 2.5.3). */
            <button
              type="button"
              onClick={() => onOpen(measure)}
              className="rounded-control transition-colors duration-(--duration-instant) hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
            >
              <span className="sr-only">{`${openLabel}${measures.length > 1 ? " · " + measure.header : ""}: `}</span>
              {amount}
            </button>
          )}
        </span>
      </td>
    );
  });
}

export type PivotTableProps = {
  /** What is drawn, already folded: the axes, the crossings and the edge's totals. */
  pivot: Pivot;
  /** What pressing a crossing does. Without it the numbers are not buttons: a cell that
   *  leads nowhere has no reason to promise it does. */
  onCell?: (row: PivotKey, column: PivotKey, measure: PivotMeasure) => void;
  /** With a height, the grid scrolls on its own and the header sticks to its edge; without
   *  one the page scrolls. It is the same rule as the other three tables', and it lives
   *  whole in `useScrollBox`. */
  height?: number | string;
  /** What this grid is. It is read aloud and it is drawn. */
  caption?: string;
};

/** A set crossed by two axes, each folding into its levels, with its totals. */
export function PivotTable({ pivot, onCell, height, caption }: PivotTableProps) {
  const copy = useUiCopy();
  const density = useDensity();
  const compact = density === "compact";
  const box = useScrollBox<HTMLDivElement>(height === undefined ? {} : { height });

  const { rows, columns } = pivot;
  /* A pivot without declared measures is the COUNT, which is what a pivot is before anybody
     asks it for a number: how many rows fall in each crossing. */
  const measures: readonly PivotMeasure[] =
    pivot.measures.length > 0 ? pivot.measures : [{ id: COUNT, header: copy.pivot.rows }];
  /* How many cells each key of the horizontal axis takes. With a single measure the line that
     names them is not needed: a line repeating «filas» twenty-four times adds nothing. */
  const perKey = measures.length;
  const namesMeasures = measures.length > 1;
  /* A horizontal axis without levels still has a header line: it holds the corner and the
     total's label. */
  const headLevels: readonly { label: string }[] =
    columns.levels.length > 0 ? columns.levels : [{ label: "" }];
  const headRows = headLevels.length + (namesMeasures ? 1 : 0);
  /* One column per level of the vertical axis, and one all the same when there is none:
     something has to hold the label of the band below. */
  const rowLevels = Math.max(rows.levels.length, 1);
  const withRowTotal = pivot.rowTotal !== undefined;
  const withColumnTotal = pivot.columnTotal !== undefined;

  const pad = compact ? "px-2 py-1" : "px-3 py-1.5";
  const headPad = compact ? "px-2 py-1.5" : "px-3 py-2";
  /* The background goes in EVERY cell and not on the `<tr>`: the first column is `sticky` and
     needs its own to cover what passes beneath. The hover is the same: an alpha on the row
     would show through the stuck column, so the mark is a layer inside each cell, with its
     corners rounded. */
  const headCell = `bg-ground text-meta font-medium text-muted ${headPad}`;

  return (
    <div
      ref={box.ref}
      tabIndex={box.tabIndex}
      className={`min-w-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${box.className}`}
      style={box.style}
    >
      <table className="w-full border-separate border-spacing-0 px-1">
        {caption === undefined ? null : (
          <caption
            className={`text-left text-meta text-muted ${byDensity(density, "px-3 pb-2", "px-2 pb-1.5")}`}
          >
            {caption}
          </caption>
        )}

        <thead className="sticky z-20 bg-ground" style={stickyTop}>
          {headLevels.map((level, at) => (
            <tr key={`${level.label}-${String(at)}`}>
              {at === 0 ? (
                /* THE CORNER. It says the levels of the vertical axis, which is what turns
                   «sintético» into «procedencia: sintético» without repeating it on every
                   row. */
                <th
                  scope="col"
                  colSpan={rowLevels}
                  rowSpan={headRows}
                  className={`sticky left-0 z-10 border-b text-left whitespace-nowrap ${namesMeasures ? "border-line-strong" : "border-line"} ${headCell}`}
                >
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    {rows.levels.map((one) => (
                      <span key={`${one.field}-${one.grain ?? ""}`}>{one.label}</span>
                    ))}
                  </span>
                </th>
              ) : null}

              {/* THIS level's label, covering the columns that hang from it. */}
              {axisSpans(columns, at).map((span) => (
                <th
                  key={`${span.label}-${String(span.at)}`}
                  scope="col"
                  colSpan={span.span * perKey}
                  className={`border-b border-l border-line text-center whitespace-nowrap ${headCell}`}
                >
                  {span.label}
                </th>
              ))}

              {withRowTotal && at === 0 ? (
                <th
                  scope="col"
                  colSpan={perKey}
                  rowSpan={namesMeasures ? 1 : headRows}
                  className={`border-b text-center whitespace-nowrap ${headCell} ${namesMeasures ? "border-line border-l border-line-strong" : "border-l border-line-strong"}`}
                >
                  {copy.pivot.total}
                </th>
              ) : null}
            </tr>
          ))}

          {namesMeasures ? (
            <tr>
              {columns.keys.map((key) =>
                measures.map((measure) => (
                  <th
                    key={`${pathKey(key)}-${measure.id}`}
                    scope="col"
                    className={`border-b border-line-strong border-l border-line text-right whitespace-nowrap ${headCell}`}
                  >
                    {measure.header}
                  </th>
                )),
              )}
              {withRowTotal
                ? measures.map((measure) => (
                    <th
                      key={`total-${measure.id}`}
                      scope="col"
                      className={`border-b border-line-strong border-l border-line text-right whitespace-nowrap ${headCell}`}
                    >
                      {measure.header}
                    </th>
                  ))
                : null}
            </tr>
          ) : null}
        </thead>

        <tbody>
          {rows.keys.map((key, at) => {
            const starts = keyStarts(key, rows.keys[at - 1]);
            /* The key IDENTIFIES and the label is read: here the label is drawn, the only
               thing that changes with the language. What is compared to know whether a
               stretch starts is still the key. */
            const said = axisLabels(rows, key);
            const rule =
              withColumnTotal && at === rows.keys.length - 1 ? "" : "border-b border-line";
            return (
              <tr key={pathKey(key)} className="group/row">
                {(rows.levels.length === 0 ? [""] : said).map((part, level) => (
                  <th
                    key={String(level)}
                    scope="row"
                    className={`relative overflow-hidden bg-surface text-left text-meta font-normal whitespace-nowrap text-ink first:rounded-l-control ${pad} ${rule} ${
                      /* Only the outer level stays stuck: see the note above on why the
                         inner ones do not. */
                      level === 0 ? "sticky left-0 z-10" : ""
                    }`}
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 group-hover/row:bg-ink/4"
                    />
                    {/* The value is written when it CHANGES: a repeated stretch is not new
                        information. Drawn once, said every time: a row header is how a
                        screen reader says which row a figure is in. */}
                    <span className={starts[level] === true ? "relative" : "sr-only"}>
                      {part}
                    </span>
                  </th>
                ))}

                {columns.keys.map((column) => {
                  const cell = pivot.cell(key, column);
                  return (
                    <Values
                      key={pathKey(column)}
                      cell={cell}
                      measures={measures}
                      compact={compact}
                      rule={rule}
                      onOpen={
                        onCell === undefined || cell === undefined
                          ? undefined
                          : (measure) => onCell(key, column, measure)
                      }
                      openLabel={
                        onCell === undefined || cell === undefined
                          ? undefined
                          : fillCopy(copy.pivot.open, {
                              row: said.join(" · "),
                              column: axisLabels(columns, column).join(" · "),
                            })
                      }
                    />
                  );
                })}

                {withRowTotal ? (
                  <Values
                    cell={pivot.rowTotal?.(key)}
                    measures={measures}
                    compact={compact}
                    strong
                    rule={rule}
                  />
                ) : null}
              </tr>
            );
          })}
        </tbody>

        {withColumnTotal ? (
          <tfoot>
            <tr>
              <th
                scope="row"
                colSpan={rowLevels}
                /* Opaque and not an alpha: it is a stuck cell, and an alpha would show the
                   rows passing beneath. */
                className={`sticky left-0 z-10 border-t border-line-strong bg-ground text-left text-meta font-semibold whitespace-nowrap text-ink ${pad}`}
              >
                {copy.pivot.total}
              </th>
              {columns.keys.map((column) => (
                <Values
                  key={pathKey(column)}
                  cell={pivot.columnTotal?.(column)}
                  measures={measures}
                  compact={compact}
                  strong
                  rule="border-t border-line-strong"
                />
              ))}
              {/* THE CORNER BELOW: everything folded once. It is the only number that cannot
                  be worked out from any other when the measure is not a sum, and that is
                  why it is asked for apart. */}
              {withRowTotal ? (
                <Values
                  cell={pivot.total}
                  measures={measures}
                  compact={compact}
                  strong
                  rule="border-t border-line-strong"
                />
              ) : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
