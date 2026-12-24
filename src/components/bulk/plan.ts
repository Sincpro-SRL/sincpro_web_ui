/* ==================================================================== *
 *  THE BULK PLAN — what a pasted sheet would do, before it does it.
 *
 *  Plain functions, no React: the rule «which rows are ready, which are wrong, which change
 *  nothing» is what a mass load gets wrong, so it is tested in Node and read here in one file.
 *
 *      sheet (text)  →  readSheet   which column is which field
 *                    →  planOf      each row: new · changes · same · wrong
 *                    →  BulkLoad    draws it, corrects a cell, asks which to apply
 *
 *  A row is never half right. One wrong cell keeps the WHOLE row out, and the others go on:
 *  refusing two hundred rows for one typo is how people go back to typing them one by one.
 * ==================================================================== */

/** What a cell's text means for its field: a value, or the sentence that says why not. */
export type Parsed = { value: unknown } | { error: string };

export type BulkField<T> = {
  id: string;
  label: string;
  /** Other headings a sheet may use for it: «Precio» also as «PVP», «precio unitario». */
  aliases?: readonly string[];
  /** Without it a row is not complete. */
  required?: boolean;
  /** Reads the text of the cell. Absent: the text, trimmed. */
  parse?: (text: string) => Parsed;
  /** The field of an existing record, to know whether the row changes it. */
  valueOf: (record: T) => unknown;
  /** How a value is written in the review. Absent: `String(value)`. */
  format?: (value: unknown) => string;
};

/** Which field each column of the sheet is. `null` = the column is ignored. */
export type BulkMapping = readonly (string | null)[];

export type BulkSheet = {
  mapping: BulkMapping;
  /** The rows without the heading. */
  rows: readonly (readonly string[])[];
};

export type BulkCell = { text: string; value?: unknown; error?: string };

export type BulkRow<T> = {
  /** Its place in the sheet: the key while it is corrected. */
  index: number;
  /** The value that says which record it is, as text. */
  key: string;
  kind: "new" | "changed" | "same" | "wrong";
  cells: Readonly<Record<string, BulkCell>>;
  /** The record it would change. Absent for a new one. */
  record?: T;
  /** The fields that change. For a new one, every field written. */
  changes: readonly string[];
  /** Why the server refused the row as a whole. */
  refusal?: string;
};

/** Accents, case, spaces and signs do not make another heading: «Código » is «codigo». */
function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Which column is which field. With a heading, by name; without one, by position. A first row
 * is a heading when at least one of its cells names a field — a sheet copied without its
 * headings is the usual paste, and its first record must not be eaten.
 */
export function readSheet<T>(
  grid: readonly (readonly string[])[],
  fields: readonly BulkField<T>[],
): BulkSheet {
  const first = grid[0] ?? [];
  const taken = new Set<string>();
  const named = first.map((heading) => {
    const said = plain(heading);
    const field = fields.find(
      (one) =>
        !taken.has(one.id) &&
        [one.id, one.label, ...(one.aliases ?? [])].some((name) => plain(name) === said),
    );
    if (field === undefined || said === "") return null;
    taken.add(field.id);
    return field.id;
  });
  const width = Math.max(0, ...grid.map((row) => row.length));
  return taken.size > 0
    ? {
        mapping: Array.from({ length: width }, (_, i) => named[i] ?? null),
        rows: grid.slice(1),
      }
    : {
        mapping: Array.from({ length: width }, (_, i) => fields[i]?.id ?? null),
        rows: grid,
      };
}

export type BulkWords = { required: string; repeated: string };

/** What each row of the sheet would do to the records there are. */
export function planOf<T>({
  sheet,
  fields,
  keyField,
  records,
  words,
}: {
  sheet: BulkSheet;
  fields: readonly BulkField<T>[];
  /** The field that says which record a row is: the code, the tax id. */
  keyField: string;
  records: readonly T[];
  words: BulkWords;
}): BulkRow<T>[] {
  const key = fields.find((one) => one.id === keyField);
  if (key === undefined)
    throw new Error(`planOf: no field "${keyField}" to tell the records`);
  const byKey = new Map(records.map((one) => [String(key.valueOf(one)), one]));
  const seen = new Set<string>();

  return sheet.rows.flatMap((texts, index): BulkRow<T>[] => {
    if (texts.every((one) => one.trim() === "")) return [];
    const cells: Record<string, BulkCell> = {};
    for (const field of fields) {
      const at = sheet.mapping.indexOf(field.id);
      /* A field the sheet does not bring is not touched: absent is not «empty it». */
      if (at !== -1) cells[field.id] = readCell(field, texts[at] ?? "", words);
      else if (field.id === keyField) cells[field.id] = { text: "", error: words.required };
    }
    const keyCell = cells[keyField]!;
    const name = keyCell.error === undefined ? String(keyCell.value) : keyCell.text;
    if (keyCell.error === undefined) {
      /* The second one would silently win over the first: the person says which. */
      if (seen.has(name)) cells[keyField] = { ...keyCell, error: words.repeated };
      seen.add(name);
    }
    const record = byKey.get(name);
    if (record === undefined) {
      for (const field of fields) {
        if (field.required === true && cells[field.id] === undefined)
          cells[field.id] = { text: "", error: words.required };
      }
    }
    const changes = fields
      .filter((field) => {
        const cell = cells[field.id];
        if (cell === undefined || cell.error !== undefined) return false;
        return record === undefined
          ? cell.value !== null
          : !sameValue(field.valueOf(record), cell.value);
      })
      .map((field) => field.id);
    const wrong = Object.values(cells).some((one) => one.error !== undefined);
    return [
      {
        index,
        key: name,
        kind: wrong
          ? "wrong"
          : record === undefined
            ? "new"
            : changes.length === 0
              ? "same"
              : "changed",
        cells,
        record,
        changes,
      },
    ];
  });
}

/** Why the server did not take a row it was sent. */
export type BulkRefusal = {
  /** The row's `index`. */
  index: number;
  /** The server's reason, as a person reads it. */
  message: string;
  /** The field it is about. Absent: the row as a whole, which can be sent again as it is. */
  field?: string;
};

/**
 * The plan with what the server refused. A refusal about a field is that cell's error, so the row
 * waits until it is written again; one about the whole row is said beside it and the row stays
 * ready — a closed period or a lost connection is not corrected in a cell.
 */
export function withRefusals<T>(
  plan: readonly BulkRow<T>[],
  refused: readonly BulkRefusal[],
  fields: readonly BulkField<T>[],
): BulkRow<T>[] {
  return plan.map((row) => {
    const refusal = refused.find((one) => one.index === row.index);
    if (refusal === undefined) return row;
    const field = fields.find((one) => one.id === refusal.field);
    if (field === undefined) return { ...row, refusal: refusal.message };
    const cell = { ...(row.cells[field.id] ?? { text: "" }), error: refusal.message };
    return { ...row, kind: "wrong", cells: { ...row.cells, [field.id]: cell } };
  });
}

function readCell<T>(field: BulkField<T>, text: string, words: BulkWords): BulkCell {
  const said = text.trim();
  if (said === "")
    return field.required === true ? { text, error: words.required } : { text, value: null };
  const read = field.parse?.(said) ?? { value: said };
  return "error" in read ? { text, error: read.error } : { text, value: read.value };
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return +a === +b;
  return (a ?? null) === (b ?? null);
}

/** The sheet with one cell written again: correcting is reading the sheet once more, so a
 *  corrected code finds its record and frees the row that repeated it. */
export function withCell(
  sheet: BulkSheet,
  index: number,
  fieldId: string,
  text: string,
): BulkSheet {
  const at = sheet.mapping.indexOf(fieldId);
  if (at === -1) return withColumn(sheet, fieldId, index, text);
  return {
    ...sheet,
    rows: sheet.rows.map((row, i) => {
      if (i !== index) return row;
      const next = [...row];
      while (next.length <= at) next.push("");
      next[at] = text;
      return next;
    }),
  };
}

/** A required field the sheet did not bring gets a column of its own when it is written. */
function withColumn(
  sheet: BulkSheet,
  fieldId: string,
  index: number,
  text: string,
): BulkSheet {
  const at = sheet.mapping.length;
  return {
    mapping: [...sheet.mapping, fieldId],
    rows: sheet.rows.map((row, i) => {
      const next = [...row];
      while (next.length < at) next.push("");
      next[at] = i === index ? text : "";
      return next;
    }),
  };
}

/**
 * A number as people write it in either half of the world: `1.234,50`, `1,234.50`, `1234.5`,
 * `Bs 350`. The LAST separator is the decimal one when both are there; alone, it is the
 * decimal of the language. `5OO` is not a number, and saying so is the point.
 */
export function parseAmount(text: string, decimal: "," | "." = ","): number | null {
  const bare = text.replace(/^[^\d-]*?(?=-?\d)/, "").replace(/\s/g, "");
  if (!/^-?\d[\d.,]*$/.test(bare)) return null;
  const lastComma = bare.lastIndexOf(",");
  const lastDot = bare.lastIndexOf(".");
  const mark =
    lastComma !== -1 && lastDot !== -1 ? (lastComma > lastDot ? "," : ".") : decimal;
  const thousands = mark === "," ? "." : ",";
  const [whole = "", ...rest] = bare.split(mark);
  if (rest.length > 1 || (rest[0] ?? "").includes(thousands)) return null;
  /* A thousands mark that does not cut in threes was not one: «350.5» read with a comma. */
  const groups = whole.replace("-", "").split(thousands);
  if (groups.length > 1 && !groups.slice(1).every((one) => one.length === 3)) return null;
  const value = Number(`${whole.split(thousands).join("")}.${rest[0] ?? "0"}`);
  return Number.isFinite(value) ? value : null;
}
