import {
  axisLabels,
  axisSpans,
  keyStarts,
  type Pivot,
  type PivotMeasure,
} from "@sincpro/web-ui/foundations/pivot";
import { currentCopy } from "@sincpro/web-ui/foundations/uiCopy";
import {
  writeXlsx,
  type XlsxCell,
  type XlsxMerge,
  type XlsxSheet,
} from "@sincpro/web-ui/foundations/xlsx";
import { downloadXlsx } from "@sincpro/web-ui/foundations/xlsxDownload";

/**
 * THE PIVOT AS A SPREADSHEET: the same grid, in a file.
 *
 * ── Why this exists and «exporting the table» is not enough ─────────
 *
 * A grid that goes out to Excel as plain text loses the three things that
 * made it a grid: the header stops being a hierarchy, the numbers stop
 * adding up and the holes become zeros. All three are fixed here:
 *
 *     the header       goes with MERGED cells, so «2026» keeps covering its
 *                      four quarters
 *     the numbers      go in as numbers, with their format — not as text that
 *                      looks like a number and cannot be summed
 *     the holes        are not written. An absent cell in the file is the
 *                      same as a crossing without rows on the screen
 *
 * And the labels are frozen, for the same reason they stay stuck on the
 * screen.
 *
 * ── What the file CANNOT say ────────────────────────────────────────
 *
 * In the grid, an empty crossing and a measure that does not apply are drawn differently:
 * blank the first, a dot the second. In the spreadsheet both are an empty
 * cell, and that is deliberate — a dot inside a column of numbers turns it
 * into a text column, and there the ability to sum it is lost, which is what
 * somebody downloads a spreadsheet for.
 *
 * ── What this exports is what is in hand ────────────────────────────
 *
 * Which is exactly everything, and that is why the pivot is the presentation where exporting
 * from the browser does not lie: the whole grid has already come down —they are labels and numbers
 * folded, not the records— so the file says the same as the screen.
 * A paginated list is not that lucky and its export is another conversation.
 */

export type PivotSheetOptions = {
  /** The name of the tab, and of the file when it is downloaded. */
  name?: string;
  /** A line above everything that says what this grid is. */
  caption?: string;
};

/** How wide a column is, in characters. Labels carry names and
 *  values carry numbers: giving them the same width leaves the names cut off
 *  next to half-empty columns of numbers. */
const LABEL_WIDTH = 24;
const VALUE_WIDTH = 14;

/** The implicit measure: the count, just like in the grid. */
const COUNT = "\u0000count";

function measuresOf(pivot: Pivot): readonly PivotMeasure[] {
  return pivot.measures.length > 0
    ? pivot.measures
    : [{ id: COUNT, header: currentCopy().pivot.rows }];
}

function valueOf(
  cell: { count: number; values: Readonly<Record<string, number | null>> } | undefined,
  measure: PivotMeasure,
): number | null {
  if (cell === undefined) return null;
  return measure.id === COUNT ? cell.count : (cell.values[measure.id] ?? null);
}

/**
 * The grid, as a spreadsheet.
 *
 * It returns the SHAPE and not the file: the same data serves to download it here,
 * to send it to a server that writes the workbook with more sheets, or to
 * look at it in a test without unzipping anything.
 */
export function pivotSheet(pivot: Pivot, options: PivotSheetOptions = {}): XlsxSheet {
  const copy = currentCopy();
  const measures = measuresOf(pivot);
  const perKey = measures.length;
  const namesMeasures = measures.length > 1;
  const headLevels = pivot.columns.levels.length > 0 ? pivot.columns.levels : [""];
  const rowLevels = Math.max(pivot.rows.levels.length, 1);
  const withRowTotal = pivot.rowTotal !== undefined;
  const withColumnTotal = pivot.columnTotal !== undefined;

  /* The title takes a line and shifts everything below it. It is counted once here
     so that none of the four parts has to remember it again. */
  const top = options.caption === undefined ? 0 : 1;
  const headRows = top + headLevels.length + (namesMeasures ? 1 : 0);

  const cells: XlsxCell[] = [];
  const merges: XlsxMerge[] = [];

  if (options.caption !== undefined) {
    cells.push({ row: 0, column: 0, value: options.caption, bold: true });
  }

  /* The first column of values, and that of the margins: everything on the right
     is placed from here. */
  const firstValue = rowLevels;
  const totalColumn = firstValue + pivot.columns.keys.length * perKey;

  /* THE LABELS OF THE VERTICAL AXIS. They go in the LAST row of the header —the one of
     the measures when there is more than one— and not in the last of the levels: what
     they have to do is stay stuck above the column they label, and a
     blank row in between detaches them from exactly what they name. */
  pivot.rows.levels.forEach((level, at) => {
    cells.push({ row: headRows - 1, column: at, value: level.label, bold: true });
  });

  /* THE HEADER OF THE HORIZONTAL AXIS: one row per level, each label
     merged over the columns that hang from it. */
  headLevels.forEach((_level, at) => {
    for (const span of axisSpans(pivot.columns, at)) {
      const column = firstValue + span.at * perKey;
      const width = span.span * perKey;
      cells.push({ row: top + at, column, value: span.label, bold: true });
      if (width > 1) merges.push({ row: top + at, column, rows: 1, columns: width });
    }
  });

  if (withRowTotal) {
    /* The margin's label covers the rows of the levels —not the one of the
       measures, which below says which is which— and its columns, one per measure. */
    cells.push({ row: top, column: totalColumn, value: copy.pivot.total, bold: true });
    if (perKey > 1 || headLevels.length > 1) {
      merges.push({
        row: top,
        column: totalColumn,
        rows: headLevels.length,
        columns: perKey,
      });
    }
  }

  /* THE ROW OF THE MEASURES, when there is more than one: without it, two columns
     under the same quarter do not say which is which. */
  if (namesMeasures) {
    const row = top + headLevels.length;
    pivot.columns.keys.forEach((_key, at) => {
      measures.forEach((measure, index) => {
        cells.push({
          row,
          column: firstValue + at * perKey + index,
          value: measure.header,
          bold: true,
        });
      });
    });
    if (withRowTotal) {
      measures.forEach((measure, index) => {
        cells.push({ row, column: totalColumn + index, value: measure.header, bold: true });
      });
    }
  }

  /** The numbers of a crossing, in the column where its block starts. */
  const putValues = (
    row: number,
    column: number,
    cell: { count: number; values: Readonly<Record<string, number | null>> } | undefined,
    bold: boolean,
  ) => {
    measures.forEach((measure, index) => {
      const value = valueOf(cell, measure);
      /* A cell without a number is NOT written: see the note above about what
         the file cannot say. */
      if (value === null) return;
      cells.push({
        row,
        column: column + index,
        value,
        ...(bold ? { bold: true } : {}),
        ...(measure.numberFormat === undefined ? {} : { format: measure.numberFormat }),
      });
    });
  };

  /* THE BODY. */
  pivot.rows.keys.forEach((key, at) => {
    const row = headRows + at;
    const starts = keyStarts(key, pivot.rows.keys[at - 1]);
    /* The LABEL is written, which is what was seen on screen: a file that
       says «2026-09» where the grid said «Septiembre» is no longer the same document — another one. */
    const said = pivot.rows.levels.length === 0 ? [] : axisLabels(pivot.rows, key);
    said.forEach((part, level) => {
      /* The repeated segment is not written in the file either. It could be written
         —a spreadsheet does not have the screen's visual-noise problem— but
         then the file would say something different from what was seen, and what is
         downloaded has to be what was being looked at. */
      if (starts[level] === true) cells.push({ row, column: level, value: part });
    });

    pivot.columns.keys.forEach((column, columnAt) => {
      putValues(row, firstValue + columnAt * perKey, pivot.cell(key, column), false);
    });
    if (withRowTotal) putValues(row, totalColumn, pivot.rowTotal?.(key), true);
  });

  /* THE BAND AT THE BOTTOM. */
  if (withColumnTotal) {
    const row = headRows + pivot.rows.keys.length;
    cells.push({ row, column: 0, value: copy.pivot.total, bold: true });
    if (rowLevels > 1) merges.push({ row, column: 0, rows: 1, columns: rowLevels });
    pivot.columns.keys.forEach((column, at) => {
      putValues(row, firstValue + at * perKey, pivot.columnTotal?.(column), true);
    });
    if (withRowTotal) putValues(row, totalColumn, pivot.total, true);
  }

  const widths = [
    ...Array.from({ length: rowLevels }, () => LABEL_WIDTH),
    ...Array.from(
      { length: pivot.columns.keys.length * perKey + (withRowTotal ? perKey : 0) },
      () => VALUE_WIDTH,
    ),
  ];

  return {
    name: options.name ?? copy.present.pivot,
    cells,
    merges,
    widths,
    /* The whole header and the label columns are frozen: it is the same as what
       `sticky` does on the screen, and for the same reason. */
    freeze: { rows: headRows, columns: rowLevels },
  };
}

/** The bytes of the `.xlsx` of a grid. */
export function pivotXlsx(pivot: Pivot, options: PivotSheetOptions = {}): Uint8Array {
  return writeXlsx(pivotSheet(pivot, options));
}

/**
 * Download the grid as a spreadsheet, in one line.
 *
 * It exists so that whoever uses it does not write the assembly again: three consumers
 * chaining `pivotSheet → writeXlsx → downloadXlsx` by hand are three places
 * where somebody forgets the title or the file name, and then the
 * same grid downloads differently depending on which screen it came from.
 */
export function downloadPivot(pivot: Pivot, options: PivotSheetOptions = {}): void {
  downloadXlsx(options.name ?? currentCopy().present.pivot, pivotXlsx(pivot, options));
}
