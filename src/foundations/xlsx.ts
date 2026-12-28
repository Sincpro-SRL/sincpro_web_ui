/**
 * WRITING AN EXCEL SPREADSHEET, with no library.
 *
 * ── Why there is no dependency ──────────────────────────────────────
 *
 * An `.xlsx` is a ZIP with six XML files inside, and the ZIP only gets hard
 * when it has to compress. **There is nothing to compress**: the format admits
 * `stored` entries —method 0, the bytes as they are— and Excel opens them all the same. All that
 * is left of the ZIP is a CRC32 and three headers of fixed positions.
 *
 * On the other side, the libraries of the trade weigh between half a megabyte and one, bring their
 * own model of workbook, styles and formulas, and this design system is
 * published as source for whoever consumes it to compile — including, some
 * day, a phone. A megabyte of spreadsheet writer inside a package of
 * components is carried by everyone who imports a button.
 *
 * ── What it does and what it does not ───────────────────────────────
 *
 * It does what a grid needs in order not to lie on the way out: text and numbers in their
 * real type, merged cells, number format per cell, bold, column
 * width and frozen panes. **An absent cell is not written**, which is how
 * the format says «there is nothing here» — a hole is still a hole
 * inside the file.
 *
 * It does no formulas, colors, borders, or multiple sheets. The day one of
 * those is needed it is added here; none changes the shape of what is already there.
 *
 * ── Where this ends and the browser begins ──────────────────────────
 *
 * `writeXlsx` returns BYTES and not a file: `Uint8Array` exists
 * everywhere, and so the same thing serves to download a file, to send it over the network or
 * to write it in a test. Downloading it is `downloadXlsx`, the only piece that needs a
 * browser — so it lives in `xlsxDownload.ts`, with `"use client"`, and this module stays
 * without it: a server component (a route that answers with the file) calls `writeXlsx`.
 */

/** A cell. The position goes in the cell and not in a matrix because a grid
 *  with holes is mostly empty, and a matrix of 288 positions for 40
 *  values is a matrix that has to be filled with something. */
export type XlsxCell = {
  /** Zero-based, like the indices of everything else. */
  row: number;
  column: number;
  /** A number goes in as a number: without that, Excel receives text and does not sum, which is
   *  the first thing somebody tries to do with an exported spreadsheet. */
  value: string | number;
  bold?: boolean;
  /** The Excel format code —`#,##0.00`, `0.0%`, `#,##0 "Bs."`—, which is
   *  something other than a JavaScript function: a file cannot carry a
   *  function inside. */
  format?: string;
};

/** A merge: from where, and how many rows and columns it covers. */
export type XlsxMerge = {
  row: number;
  column: number;
  rows: number;
  columns: number;
};

export type XlsxSheet = {
  /** The name of the tab. Excel forbids `[]:*?/\` and more than 31 characters, and
   *  an invalid name does not give an error: it gives a file that does not open. It is trimmed
   *  here. */
  name: string;
  cells: readonly XlsxCell[];
  merges?: readonly XlsxMerge[];
  /** The width of each column, in characters. Missing = the default width. */
  widths?: readonly number[];
  /** How many rows from the top and columns from the left stay still when
   *  scrolling. It is the same as what `sticky` does in the grid, and for the same
   *  reason: a number without its label is a loose number. */
  freeze?: { rows: number; columns: number };
};

/* ---------------------------------------------------------------- *
 *  XML
 * ---------------------------------------------------------------- */

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function escapeXml(text: string): string {
  return (
    text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      /* Control characters are not valid XML, and a single one —a `\0` that
       traveled inside a label— makes the whole file unreadable. */
      // eslint-disable-next-line no-control-regex -- matching control characters is the point
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
  );
}

/** The name of a column in Excel notation: 0 → A, 25 → Z, 26 → AA. */
export function columnName(index: number): string {
  let rest = index + 1;
  let out = "";
  while (rest > 0) {
    out = String.fromCharCode(65 + ((rest - 1) % 26)) + out;
    rest = Math.floor((rest - 1) / 26);
  }
  return out;
}

/** What Excel accepts as a tab name. The forbidden ones are replaced by a
 *  space and runs of spaces are merged into one: «Ventas/2026: [todas]»
 *  has four forbidden characters followed by a space, and without merging them the
 *  tab would be left with a gap of four. */
function sheetName(name: string): string {
  const clean = name
    .replace(/[[\]:*?/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length === 0 ? "Hoja 1" : clean.slice(0, 31);
}

/**
 * The styles the file will need, one per combination of bold and
 * format that appears.
 *
 * They are gathered from the cells and not declared beforehand: a workbook with twelve
 * styles where two are used is a bigger file that nobody asked for, and one with
 * a missing style is a file that does not open.
 */
function styleIndex(cells: readonly XlsxCell[]): {
  formats: string[];
  styles: { bold: boolean; format: string | undefined }[];
  of: (cell: XlsxCell) => number;
} {
  const formats: string[] = [];
  const styles: { bold: boolean; format: string | undefined }[] = [
    { bold: false, format: undefined },
  ];
  const keyOf = (cell: XlsxCell) =>
    `${cell.bold === true ? "b" : ""}\u0000${cell.format ?? ""}`;
  const seen = new Map<string, number>([[keyOf({ row: 0, column: 0, value: "" }), 0]]);

  for (const cell of cells) {
    const key = keyOf(cell);
    if (seen.has(key)) continue;
    if (cell.format !== undefined && !formats.includes(cell.format))
      formats.push(cell.format);
    seen.set(key, styles.length);
    styles.push({ bold: cell.bold === true, format: cell.format });
  }

  return { formats, styles, of: (cell) => seen.get(keyOf(cell)) ?? 0 };
}

function stylesXml(index: ReturnType<typeof styleIndex>): string {
  /* 164 is the first free id: 0 to 163 are the formats that Excel ships
     built in, and overriding one of them changes how cells that are not
     ours are read. */
  const formatIdOf = (format: string) => 164 + index.formats.indexOf(format);
  const formatsXml =
    index.formats.length === 0
      ? ""
      : `<numFmts count="${String(index.formats.length)}">${index.formats
          .map(
            (format) =>
              `<numFmt numFmtId="${String(formatIdOf(format))}" formatCode="${escapeXml(format)}"/>`,
          )
          .join("")}</numFmts>`;

  const stylesOfCells = index.styles
    .map((style) => {
      const format = style.format === undefined ? 0 : formatIdOf(style.format);
      return (
        `<xf numFmtId="${String(format)}" fontId="${style.bold ? "1" : "0"}" fillId="0" borderId="0" xfId="0"` +
        `${format === 0 ? "" : ' applyNumberFormat="1"'}${style.bold ? ' applyFont="1"' : ""}/>`
      );
    })
    .join("");

  /* The two fills and the empty border are not decorative: Excel requires that
     fill 0 be `none` and 1 be `gray125`, and rejects the workbook if they are missing. */
  return (
    `${HEADER}<styleSheet xmlns="${MAIN}">${formatsXml}` +
    `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
    `<fills count="2"><fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${String(index.styles.length)}">${stylesOfCells}</cellXfs>` +
    /* The declared «Normal» style. Without it, the workbook opens anyway but without a
       default style, and each reader invents its own: Excel puts that of its
       theme and another reader warns that it is missing. A file that triggers a warning is a
       file somebody is going to distrust. */
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

function sheetXml(sheet: XlsxSheet, index: ReturnType<typeof styleIndex>): string {
  /* Rows go in order and so do the cells of each row: the format
     asks for it, and a file with a cell out of order opens with a warning of
     «unreadable content». Whoever assembles the cells has no reason to know it. */
  const byRow = new Map<number, XlsxCell[]>();
  for (const cell of sheet.cells) {
    const here = byRow.get(cell.row);
    if (here === undefined) byRow.set(cell.row, [cell]);
    else here.push(cell);
  }

  const rows = [...byRow.entries()]
    .sort((one, other) => one[0] - other[0])
    .map(([row, cells]) => {
      const inside = [...cells]
        .sort((one, other) => one.column - other.column)
        .map((cell) => {
          const ref = `${columnName(cell.column)}${String(row + 1)}`;
          const style = index.of(cell);
          const styleAttribute = style === 0 ? "" : ` s="${String(style)}"`;
          return typeof cell.value === "number"
            ? `<c r="${ref}"${styleAttribute}><v>${String(cell.value)}</v></c>`
            : `<c r="${ref}"${styleAttribute} t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${String(row + 1)}">${inside}</row>`;
    })
    .join("");

  const freeze =
    sheet.freeze === undefined || (sheet.freeze.rows === 0 && sheet.freeze.columns === 0)
      ? ""
      : `<pane xSplit="${String(sheet.freeze.columns)}" ySplit="${String(sheet.freeze.rows)}"` +
        ` topLeftCell="${columnName(sheet.freeze.columns)}${String(sheet.freeze.rows + 1)}"` +
        ` activePane="bottomRight" state="frozen"/>`;

  const columns =
    sheet.widths === undefined || sheet.widths.length === 0
      ? ""
      : `<cols>${sheet.widths
          .map(
            (width, at) =>
              `<col min="${String(at + 1)}" max="${String(at + 1)}" width="${String(width)}" customWidth="1"/>`,
          )
          .join("")}</cols>`;

  /* `mergeCells` goes AFTER `sheetData`. The order of the elements is part
     of the schema, not a convention. */
  const merges =
    sheet.merges === undefined || sheet.merges.length === 0
      ? ""
      : `<mergeCells count="${String(sheet.merges.length)}">${sheet.merges
          .map((merge) => {
            const from = `${columnName(merge.column)}${String(merge.row + 1)}`;
            const to = `${columnName(merge.column + merge.columns - 1)}${String(merge.row + merge.rows)}`;
            return `<mergeCell ref="${from}:${to}"/>`;
          })
          .join("")}</mergeCells>`;

  return (
    `${HEADER}<worksheet xmlns="${MAIN}">` +
    `<sheetViews><sheetView workbookViewId="0">${freeze}</sheetView></sheetViews>` +
    `${columns}<sheetData>${rows}</sheetData>${merges}</worksheet>`
  );
}

function partsOf(sheet: XlsxSheet): { name: string; text: string }[] {
  const index = styleIndex(sheet.cells);
  return [
    {
      name: "[Content_Types].xml",
      text:
        `${HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `</Types>`,
    },
    {
      name: "_rels/.rels",
      text:
        `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      text:
        `${HEADER}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets>` +
        `<sheet name="${escapeXml(sheetName(sheet.name))}" sheetId="1" r:id="rId1"/>` +
        `</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      text:
        `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${RELS}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`,
    },
    { name: "xl/styles.xml", text: stylesXml(index) },
    { name: "xl/worksheets/sheet1.xml", text: sheetXml(sheet, index) },
  ];
}

/* ---------------------------------------------------------------- *
 *  EL ZIP
 * ---------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let checksum = index;
    for (let bit = 0; bit < 8; bit += 1)
      checksum = (checksum & 1) === 1 ? 0xedb88320 ^ (checksum >>> 1) : checksum >>> 1;
    table[index] = checksum >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let checksum = 0xffffffff;
  for (const byte of bytes)
    checksum = (CRC_TABLE[(checksum ^ byte) & 0xff] ?? 0) ^ (checksum >>> 8);
  return (checksum ^ 0xffffffff) >>> 0;
}

/** The bytes of an integer, in the order the format asks for: least
 *  significant first. */
function le(value: number, bytes: number): number[] {
  const out: number[] = [];
  let rest = value;
  for (let index = 0; index < bytes; index += 1) {
    out.push(rest & 0xff);
    rest = Math.floor(rest / 256);
  }
  return out;
}

/**
 * The chunks, one after another.
 *
 * It exists so that the file is assembled by pasting BLOCKS and never byte by byte.
 * `chunks.push(...bytes)` looks the same and is not: each byte goes in as an
 * argument, and a sheet of a quarter of a megabyte —a grid of two hundred rows by
 * fifty columns— passes the engine's argument limit and blows the stack. An
 * error that only shows up with large data is the one that reaches production.
 */
function concat(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/**
 * A ZIP with UNCOMPRESSED entries.
 *
 * Method 0 —`stored`— keeps the bytes as they are, so DEFLATE is not needed
 * and the file ends up the size of its XML. An `.xlsx` of a grid is a
 * few kilobytes; compressing them would cost a dependency and save less
 * than it weighs.
 */
function zip(parts: readonly { name: string; bytes: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  /* 1980-01-01 00:00 in the MS-DOS date format, which is what the ZIP
     inherited: the year counts from 1980, so zero is the origin. Fixed, and
     not an omission — a date that changes makes two exports of the
     same data give different files, and then none of this can be
     compared in a test. */
  const TIME = 0;
  const DATE = 33;
  const encoder = new TextEncoder();
  let offset = 0;
  let centralSize = 0;

  for (const part of parts) {
    const name = encoder.encode(part.name);
    const crc = crc32(part.bytes);
    const size = part.bytes.length;

    const header = Uint8Array.from([
      ...le(0x04034b50, 4),
      ...le(20, 2),
      ...le(0, 2),
      ...le(0, 2),
      ...le(TIME, 2),
      ...le(DATE, 2),
      ...le(crc, 4),
      ...le(size, 4),
      ...le(size, 4),
      ...le(name.length, 2),
      ...le(0, 2),
    ]);
    local.push(header, name, part.bytes);

    const entry = Uint8Array.from([
      ...le(0x02014b50, 4),
      ...le(20, 2),
      ...le(20, 2),
      ...le(0, 2),
      ...le(0, 2),
      ...le(TIME, 2),
      ...le(DATE, 2),
      ...le(crc, 4),
      ...le(size, 4),
      ...le(size, 4),
      ...le(name.length, 2),
      ...le(0, 2),
      ...le(0, 2),
      ...le(0, 2),
      ...le(0, 2),
      ...le(0, 4),
      /* Where the local entry of this part starts. It is what makes the
         central directory useful: a reader goes straight to the byte instead
         of walking the file. */
      ...le(offset, 4),
    ]);
    central.push(entry, name);

    offset += header.length + name.length + size;
    centralSize += entry.length + name.length;
  }

  const end = Uint8Array.from([
    ...le(0x06054b50, 4),
    ...le(0, 2),
    ...le(0, 2),
    ...le(parts.length, 2),
    ...le(parts.length, 2),
    ...le(centralSize, 4),
    ...le(offset, 4),
    ...le(0, 2),
  ]);

  return concat([...local, ...central, end]);
}

/** The bytes of an `.xlsx` with one sheet. */
export function writeXlsx(sheet: XlsxSheet): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  return zip(
    partsOf(sheet).map((part) => ({ name: part.name, bytes: encoder.encode(part.text) })),
  );
}
