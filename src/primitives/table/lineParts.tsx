"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { ControlStateContext } from "@sincpro/web-ui/foundations/form";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { Pile } from "@sincpro/web-ui/foundations/grouping";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { type FieldNote, NoteCard } from "@sincpro/web-ui/primitives/field/note";
import { Flag } from "@sincpro/web-ui/primitives/notice/Flag";
import type { LineCell } from "@sincpro/web-ui/primitives/table/editLine";
import type { EditFlag } from "@sincpro/web-ui/primitives/table/editTypes";
import { AlertCircle, Trash2 } from "lucide-react";

/* What a line's row and a line's card have in common: a control and what is said about it, a
   warning, an error, the trash, the name of a group. */

/** The focus ring of an operable row: drawn on the row, inset, so it is not cut by the
 *  box and does not move the cells. */
export const ROW_RING =
  "outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary forced-colors:focus-visible:outline-[Highlight]";

/* `aria-describedby` is a list split on spaces, so an id that carries one would describe the
   control with two ids that do not exist. */
const idOf = (line: string, column: string, what: "error" | "required") =>
  `${line}-${column.replace(/[^\w-]/g, "_")}-${what}`;

/**
 * The control of a cell, wired through the form contract: its error and «required» reach
 * whatever control the column wrote — the package's or the application's own.
 */
export function CellControl({
  cell,
  line,
  words,
}: {
  cell: LineCell;
  line: string;
  words: UiCopy;
}) {
  const { column, control, error, isRequired } = cell;
  const describedBy = [
    error === null ? null : idOf(line, column, "error"),
    isRequired ? idOf(line, column, "required") : null,
  ]
    .filter((one) => one !== null)
    .join(" ");
  return (
    <ControlStateContext
      value={{
        describedBy: describedBy === "" ? undefined : describedBy,
        invalid: error !== null,
      }}
    >
      {/* The control's place is the same with the asterisk and without it: another one would lose
          the cursor when what is typed makes it required, or no longer. */}
      <span className="flex min-w-0 items-start gap-1">
        <span className="min-w-0 flex-1">{control}</span>
        {isRequired ? (
          <>
            {/* Ink, not danger — as a field's: «still to fill» is not «wrong». */}
            <span aria-hidden className="pt-1 text-meta text-ink">
              *
            </span>
            <span id={idOf(line, column, "required")} className="sr-only">
              {words.field.required}
            </span>
          </>
        ) : null}
      </span>
    </ControlStateContext>
  );
}

/** A cell's error, under its value: an icon and the sentence, in danger — the same shape as
 *  a field's. No `role="alert"`: errors that arrive with a save land on many rows at once,
 *  and each would interrupt the others; the control is described by it instead. */
export function CellError({
  cell,
  line,
  isUnderCard = false,
}: {
  cell: LineCell;
  line: string;
  /** Under a card there is no column to stand under: the error says its column. */
  isUnderCard?: boolean;
}) {
  return (
    <span
      id={idOf(line, cell.column, "error")}
      className={`mt-1 flex items-start gap-1 text-left text-micro font-normal whitespace-normal text-danger ${
        cell.isNumeric && !isUnderCard ? "justify-end" : ""
      }`}
    >
      <AlertCircle
        aria-hidden
        className="mt-px size-(--size-icon-sm) shrink-0"
        strokeWidth={2}
      />
      <span className="min-w-0">
        {isUnderCard ? `${cell.header}: ` : null}
        {cell.error}
      </span>
    </span>
  );
}

/** A warning's mark and, with a `noteId`, its card: what registers the note with the record. */
export function LineFlag({ flag, noteId }: { flag: EditFlag; noteId?: string | undefined }) {
  return (
    <>
      <Flag tone={flag.tone} label={flag.label}>
        {flag.detail}
      </Flag>
      {noteId === undefined ? null : (
        <NoteCard id={noteId} owner={flag.owner} note={noteOf(flag)} />
      )}
    </>
  );
}

/** The note a warning stands for, as the record lists it. */
export function noteOf({ tone, label, detail }: EditFlag): FieldNote {
  return { tone, label, detail };
}

/** The trash of a line. */
export function RemoveLine({
  words,
  tabIndex,
  onRemove,
}: {
  words: UiCopy;
  tabIndex?: number | undefined;
  onRemove: () => void;
}) {
  return (
    <IconButton
      icon={Trash2}
      label={words.editable.remove}
      size="sm"
      tone="danger"
      tabIndex={tabIndex}
      onClick={onRemove}
    />
  );
}

/** The label of a group band — its field, its value, how many rows it holds. */
export function PileTag<T>({ pile }: { pile: Pile<T> }) {
  const copy = useUiCopy();
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0 text-micro text-muted">{pile.field}</span>
      <span className="truncate text-micro font-medium text-ink">{pile.label}</span>
      <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro tabular-nums text-muted">
        {numberFormat(copy.locale).format(pile.count)}
      </span>
    </span>
  );
}

/** How far in the band of a group inside another starts. */
export function pileIndent(depth: number) {
  return depth === 0
    ? undefined
    : { paddingLeft: `calc(var(--spacing-indent) * ${depth} + 0.625rem)` };
}
