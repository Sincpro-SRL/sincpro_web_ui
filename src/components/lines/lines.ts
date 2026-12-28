import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";

/* The decisions of `LineItems` that do not need a screen: which lines a search leaves, where a
   removed line was and who takes the focus after it, and what «Listo» hands to the owner of
   the lines. Pure, so a test reads them without a browser. */

/** What a column says of a line, in plain text: what a search reads, and what names the line. */
export function columnText<T>(
  column: Pick<DataColumn<T>, "text" | "value">,
  line: T,
): string {
  return column.text?.(line) ?? String(column.value(line) ?? "");
}

/** The lines whose text contains the query, case and locale aware. An empty query is all. */
export function filterLines<T>(
  lines: readonly T[],
  query: string,
  textOf: (line: T) => string,
  locale: string,
): readonly T[] {
  const wanted = query.trim().toLocaleLowerCase(locale);
  if (wanted === "") return lines;
  return lines.filter((line) => textOf(line).toLocaleLowerCase(locale).includes(wanted));
}

/**
 * What removing a line needs to know BEFORE it is gone: its position among all the lines (so
 * «Deshacer» puts it back exactly there) and the visible line that inherits the focus — the
 * next one, or the previous one when it was the last. `null` when none is left.
 */
export function planRemoval<T>(
  lines: readonly T[],
  shown: readonly T[],
  id: string,
  getId: (line: T) => string,
): { index: number; focus: string | null } {
  const index = lines.findIndex((line) => getId(line) === id);
  const at = shown.findIndex((line) => getId(line) === id);
  const neighbour = shown[at + 1] ?? (at > 0 ? shown[at - 1] : undefined);
  return { index, focus: neighbour === undefined ? null : getId(neighbour) };
}

/** What «Listo» does with the draft: nothing yet (it is not valid), add it, or replace a line. */
export type DraftCommit<T> =
  { kind: "invalid" } | { kind: "add"; line: T } | { kind: "change"; id: string; line: T };

export function commitDraft<T>(
  id: string | null,
  draft: T,
  isValid?: (draft: T) => boolean,
): DraftCommit<T> {
  if (isValid !== undefined && !isValid(draft)) return { kind: "invalid" };
  return id === null ? { kind: "add", line: draft } : { kind: "change", id, line: draft };
}

/** One row of a pasted range, with the line it falls on. */
export type PastedLine<T> = {
  /** What each cell says, by the id of the column it falls under, as text. */
  cells: Readonly<Record<string, string>>;
  /** The row as it was copied, every cell in its order: also the ones that fall past the last
   *  column, and what the owner reads when the first row says the columns' names. */
  texts: readonly string[];
} & (
  | {
      /** It writes over a line of the document (`change`) or makes a new one (`add`, blank). */
      kind: "change" | "add";
      line: T;
    }
  | {
      /** It falls on a line that cannot be changed, or past the last one where none can be
       *  added (`null`): nothing to write, and something to say. */
      kind: "refused";
      line: T | null;
    }
);

/**
 * Which line each row of a pasted range falls on: from the one it landed on down, as in a
 * spreadsheet, and past the last one a new line for each. A section or a note takes none.
 *
 * A row with nothing in it takes its line and leaves it as it is, so what comes after a gap in
 * the copied column still falls where it was. The ones at the end of the range would only be blank
 * lines: they are not in the answer.
 */
export function pasteOverLines<T>(
  grid: readonly (readonly string[])[],
  at: { rowId: string | null; columnIds: readonly string[] },
  shown: readonly T[],
  how: {
    getId: (line: T) => string;
    /** Whether it is a line, and not a section or a note. */
    isLine: (line: T) => boolean;
    canChange: (line: T) => boolean;
    /** A blank line; without it nothing can be added. */
    newLine: (() => T) | undefined;
  },
): readonly PastedLine<T>[] {
  const landed =
    at.rowId === null ? -1 : shown.findIndex((line) => how.getId(line) === at.rowId);
  const under = landed < 0 ? [] : shown.slice(landed).filter(how.isLine);
  const rows = grid.map((row) => row.map((cell) => cell.trim()));
  const last = rows.findLastIndex((texts) => texts.some((text) => text !== ""));
  return rows.slice(0, last + 1).map((texts, index): PastedLine<T> => {
    const cells = Object.fromEntries(
      at.columnIds.slice(0, texts.length).map((id, column) => [id, texts[column] ?? ""]),
    );
    const line = under[index];
    if (line !== undefined) {
      return { kind: how.canChange(line) ? "change" : "refused", line, cells, texts };
    }
    return how.newLine === undefined
      ? { kind: "refused", line: null, cells, texts }
      : { kind: "add", line: how.newLine(), cells, texts };
  });
}
