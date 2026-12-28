import { sameProps } from "@sincpro/web-ui/foundations/sameContent";
import type { StackPlace } from "@sincpro/web-ui/primitives/table/editRules";
import type {
  EditableTableProps,
  EditBands,
  EditColumn,
  EditFlag,
} from "@sincpro/web-ui/primitives/table/editTypes";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  A LINE OF AN EDITABLE TABLE — first what it SAYS, then how it is drawn.
 *
 *  Context: the table keeps nothing of what is written, so each letter comes back as new `rows`
 *  and one letter in one line drew every line of the document: 11 ms with 190 lines of eight
 *  columns on a fast machine, several times that in an office. The columns are asked on every
 *  render — any of their functions may close over something that changed —, what they answer is
 *  written down here, and a line that says what it said is not drawn again (`LineRow`,
 *  `LineCard`). The table and a phone's card read the same.
 * ==================================================================== */

/** What one cell of a line says. */
export type LineCell = {
  /** The column's id. */
  readonly column: string;
  readonly header: string;
  readonly isNumeric: boolean;
  /** Not there on this line: drawn empty, with no error and no warning about it. */
  readonly isHidden: boolean;
  /** How it reads. */
  readonly value: ReactNode;
  /** `control` is drawn in the place of its value. */
  readonly isWritten: boolean;
  readonly control: ReactNode;
  readonly isRequired: boolean;
  readonly error: string | null;
  readonly flag: EditFlag | null;
};

/** What a control of the line being written writes with; `null` while the line is read. */
export type LineWriter<T> = ((next: T) => void) | null;

/** Asks each column what its cell says on this row. */
export function lineCells<T>(
  row: T,
  columns: readonly EditColumn<T>[],
  cellState: EditableTableProps<T>["cellState"],
  write: LineWriter<T>,
): LineCell[] {
  return columns.map((column) => {
    const cell = { column: column.id, header: column.header, isNumeric: !!column.numeric };
    const state = cellState?.(row, column.id) ?? null;
    if (state?.hidden === true) return { ...cell, ...HIDDEN };
    const isWritten = write !== null && column.edit !== undefined && state?.readonly !== true;
    return {
      ...cell,
      isHidden: false,
      value: column.render(row),
      isWritten,
      control: isWritten ? column.edit?.(row, write) : null,
      isRequired: state?.required === true,
      error: state?.error ?? null,
      flag: state?.flag ?? null,
    };
  });
}

const HIDDEN = {
  isHidden: true,
  value: null,
  isWritten: false,
  control: null,
  isRequired: false,
  error: null,
  flag: null,
} as const;

/** What a card says of one of its columns in its line of details. */
export type CardDetail = {
  readonly column: string;
  /** The column's name, before its value — unless the column says it whole (`brief`). */
  readonly header: string | null;
  readonly content: ReactNode;
};

/** The line of details of a card. A `brief` that says nothing is left out, separator included. */
export function cardDetails<T>(
  row: T,
  columns: readonly EditColumn<T>[],
  places: readonly StackPlace[],
  cells: readonly LineCell[],
): CardDetail[] {
  return columns.flatMap((column, at): CardDetail[] => {
    const cell = cells[at];
    if (cell === undefined || cell.isHidden || places[at] !== "detail") return [];
    const { id, header, brief } = column;
    if (brief === undefined) return [{ column: id, header, content: cell.value }];
    const content = brief(row);
    return saysSomething(content) ? [{ column: id, header: null, content }] : [];
  });
}

const saysSomething = (node: ReactNode) =>
  node !== null && node !== undefined && node !== false && node !== "";

/** A warning of a line — its own, or one cell's —, and the note it leaves with the record. */
export type LineWarning = { readonly noteId: string; readonly flag: EditFlag };

/** The ids of the notes a line leaves with its record: one for the line, one per cell. */
export const lineNoteId = (id: string) => `flag-${id}`;
export const cellNoteId = (id: string, column: string) => `flag-${id}-${column}`;

/** Every warning of a line, without asking its columns how they read. */
export function lineWarnings<T>(
  row: T,
  id: string,
  { columns, flag, cellState }: Pick<EditableTableProps<T>, "columns" | "flag" | "cellState">,
): LineWarning[] {
  const own = flag?.(row) ?? null;
  const warnings = own === null ? [] : [{ noteId: lineNoteId(id), flag: own }];
  for (const column of columns) {
    const state = cellState?.(row, column.id) ?? null;
    if (state?.flag == null || state.hidden === true) continue;
    warnings.push({ noteId: cellNoteId(id, column.id), flag: state.flag });
  }
  return warnings;
}

/** What a section or a note says. */
export type BandContent = {
  readonly kind: "section" | "note";
  readonly text: ReactNode;
  readonly isWritten: boolean;
  readonly control: ReactNode;
};

export function bandContent<T>(
  row: T,
  kind: "section" | "note",
  bands: EditBands<T>,
  write: LineWriter<T>,
): BandContent {
  const isWritten = write !== null && bands.edit !== undefined;
  return {
    kind,
    text: bands.render(row),
    isWritten,
    control: isWritten ? bands.edit?.(row, write) : null,
  };
}

/** What a band says in one column, under its header. */
export type BandFigure = {
  readonly column: string;
  readonly isNumeric: boolean;
  readonly content: ReactNode;
};

/** The figures of a band across the grid: where its text stops — the first column with something
 *  of its own on that row — and what the columns from there on say. `lines` are the ones a
 *  section heads; `null` for a note. */
export function bandFigures<T>(
  row: T,
  columns: readonly EditColumn<T>[],
  bands: EditBands<T>,
  lines: readonly T[] | null,
): { span: number; figures: readonly BandFigure[] } {
  const figures = columns.map((column) => ({
    column: column.id,
    isNumeric: !!column.numeric,
    content:
      column.onBands === true
        ? column.render(row)
        : lines === null
          ? null
          : (bands.total?.(column, lines) ?? null),
  }));
  const first = columns.findIndex(
    (column, at) => column.onBands === true || (figures[at]?.content ?? null) !== null,
  );
  const span = first <= 0 ? columns.length : first;
  return { span, figures: figures.slice(span) };
}

/** Whether two cells of a line are drawn the same. */
export function sameLineCell(one: LineCell, other: LineCell): boolean {
  return sameProps(one, other, { flag: sameFlag });
}

/** Whether two warnings say the same. */
export function sameFlag(one: EditFlag | null, other: EditFlag | null): boolean {
  if (one === null || other === null) return one === other;
  return sameProps(one, other);
}
