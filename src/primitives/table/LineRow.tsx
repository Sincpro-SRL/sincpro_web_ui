"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import type { Pile } from "@sincpro/web-ui/foundations/grouping";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { sameEach, sameFields, sameProps } from "@sincpro/web-ui/foundations/sameContent";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import {
  type BandContent,
  type BandFigure,
  cellNoteId,
  type LineCell,
  lineNoteId,
  sameFlag,
  sameLineCell,
} from "@sincpro/web-ui/primitives/table/editLine";
import { EditRow } from "@sincpro/web-ui/primitives/table/EditRow";
import type { EditColumn, EditFlag } from "@sincpro/web-ui/primitives/table/editTypes";
import {
  CellControl,
  CellError,
  LineFlag,
  pileIndent,
  PileTag,
  RemoveLine,
  ROW_RING,
} from "@sincpro/web-ui/primitives/table/lineParts";
import type { WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import type { EditHandlers } from "@sincpro/web-ui/primitives/table/useRowEditing";
import { memo, type ReactNode, useId } from "react";

/* ==================================================================== *
 *  THE ROWS OF THE GRID — a line, a section or a note, the band of a group.
 *
 *  Drawn again only when they SAY something else (see `editLine`): a letter in one line draws
 *  that line. What is drawn is compared; what is run is not here — a row knows itself by its id
 *  and hands it to the table's handlers.
 * ==================================================================== */

/** What the table says of a row, whatever the row is. */
export type LineState = {
  id: string;
  /** The table's words, handed down and not read here: in another language, another row. */
  words: UiCopy;
  handlers: EditHandlers;
  /** A press or a key does something on it. */
  isOperable: boolean;
  isEditing: boolean;
  /** Read, not written, in a table that is written. */
  isLocked: boolean;
  isTabStop: boolean;
  isRemovable: boolean;
};

/** What only a row of the grid has: a card is neither dragged nor left out of a window. */
type GridPlace = {
  /** The handle it is moved by; `undefined` when the rows do not move, and have no cell for it. */
  grip: ReactNode;
  /** Where a dragged row would land (`useRowReorder`). */
  landing: string;
  windowed: WindowedRow | undefined;
};

/** The padding of a cell. */
export function useCellPadding(): string {
  return byDensity(useDensity(), "px-3 py-1.5", "px-2 py-1");
}

function DrawnLine({
  id,
  words,
  handlers,
  isOperable,
  isEditing,
  isLocked,
  isTabStop,
  isRemovable,
  grip,
  landing,
  windowed,
  cells,
  flag,
}: LineState & GridPlace & { cells: readonly LineCell[]; flag: EditFlag | null }) {
  const line = useId();
  const padding = useCellPadding();
  /* The wash lives on the cells, like `Td`'s: the table is `border-separate`. */
  const mark = `border-b border-line ${isEditing ? "bg-primary/5" : "group-hover/row:bg-ink/4"}`;
  return (
    <EditRow
      as="tr"
      id={id}
      handlers={handlers}
      isOperable={isOperable}
      isEditing={isEditing}
      isTabStop={isTabStop}
      windowed={windowed}
      className={`group/row ${isOperable ? ROW_RING : ""} ${
        isOperable && !isEditing && !isLocked ? "cursor-text" : ""
      }`}
    >
      <GripCell grip={grip} mark={`${mark} ${landing}`} />
      {cells.map((cell, at) => {
        const lineFlag = at === 0 ? flag : null;
        const said = cell.isWritten ? (
          <CellControl cell={cell} line={line} words={words} />
        ) : (
          cell.value
        );
        return (
          <td
            key={cell.column}
            data-column-id={cell.column}
            className={`text-meta text-ink ${mark} ${landing} ${padding} ${
              cell.isNumeric ? "text-right tabular-nums" : ""
            }`}
          >
            {/* One being written is always inside: a warning that comes or goes with a letter
                would make another control of it, without the cursor nor the letters that follow. */}
            {cell.isWritten || lineFlag !== null || cell.flag !== null ? (
              <Flagged id={id} cell={cell} flag={lineFlag}>
                {said}
              </Flagged>
            ) : (
              said
            )}
            {cell.error === null ? null : <CellError cell={cell} line={line} />}
          </td>
        );
      })}
      <RemoveCell
        words={words}
        isRemovable={isRemovable}
        isReached={!isOperable || isTabStop}
        mark={mark}
        onRemove={() => handlers.onRemove(id)}
      />
    </EditRow>
  );
}

/** A line of the document. */
export const LineRow = memo(DrawnLine, (one, other) =>
  sameProps(one, other, {
    cells: sameEach(sameLineCell),
    flag: sameFlag,
    windowed: sameFields,
  }),
);

function DrawnBand({
  id,
  words,
  handlers,
  isOperable,
  isEditing,
  isTabStop,
  isRemovable,
  grip,
  landing,
  windowed,
  band,
  span,
  figures,
}: LineState &
  GridPlace & {
    band: BandContent;
    /** How many columns its text covers. */
    span: number;
    /** What it says in the columns after its text. */
    figures: readonly BandFigure[];
  }) {
  const padding = useCellPadding();
  const isSection = band.kind === "section";
  const wash = isEditing
    ? "bg-primary/5"
    : isSection
      ? "bg-ground group-hover/row:bg-ink/6"
      : "group-hover/row:bg-ink/4";
  const mark = `border-b border-line ${wash}`;
  return (
    <EditRow
      as="tr"
      id={id}
      handlers={handlers}
      isOperable={isOperable}
      isEditing={isEditing}
      isTabStop={isTabStop}
      windowed={windowed}
      className={`group/row ${isOperable ? ROW_RING : ""} ${
        isOperable && !isEditing ? "cursor-text" : ""
      }`}
    >
      <GripCell grip={grip} mark={`${mark} ${landing}`} />
      <td
        colSpan={span}
        data-edit={band.isWritten ? "" : undefined}
        className={`text-meta ${mark} ${landing} ${padding} ${
          isSection ? "font-semibold text-ink" : "text-muted italic"
        }`}
      >
        {band.isWritten ? band.control : band.text}
      </td>
      {figures.map((figure) => (
        <td
          key={figure.column}
          className={`text-meta text-ink ${mark} ${padding} ${
            figure.isNumeric ? "text-right font-semibold tabular-nums whitespace-nowrap" : ""
          }`}
        >
          {figure.content}
        </td>
      ))}
      <RemoveCell
        words={words}
        isRemovable={isRemovable}
        isReached={!isOperable || isTabStop}
        mark={mark}
        onRemove={() => handlers.onRemove(id)}
      />
    </EditRow>
  );
}

/** A section or a note, across the grid. */
export const BandRow = memo(DrawnBand, (one, other) =>
  sameProps(one, other, {
    band: sameProps,
    figures: sameEach(sameProps),
    windowed: sameFields,
  }),
);

/** The band of a group. It respects the grid: the label in the first column and each total under
 *  its own — a total in a corner forces you to look for which column it belongs to. */
export function PileBand<T>({
  pile,
  columns,
  totalOf,
  hasGrip,
  isRemovable,
  windowed,
}: {
  pile: Pile<T>;
  columns: readonly EditColumn<T>[];
  totalOf: (column: EditColumn<T>) => ReactNode;
  hasGrip: boolean;
  isRemovable: boolean;
  windowed: WindowedRow | undefined;
}) {
  const padding = useCellPadding();
  return (
    <tr {...windowed}>
      {hasGrip ? <td className="w-0 bg-ground" /> : null}
      {columns.map((column, at) => (
        <td
          key={column.id}
          className={`bg-ground text-meta ${padding} ${
            column.numeric === true ? "text-right tabular-nums" : ""
          }`}
          style={at === 0 ? pileIndent(pile.depth) : undefined}
        >
          {at === 0 ? <PileTag pile={pile} /> : totalOf(column)}
        </td>
      ))}
      {isRemovable ? <td className="w-0 bg-ground" /> : null}
    </tr>
  );
}

function GripCell({ grip, mark }: { grip: ReactNode; mark: string }) {
  if (grip === undefined) return null;
  return <td className={`w-0 py-1 pr-0 pl-1 align-middle ${mark}`}>{grip}</td>;
}

/** What a cell says after its marks: the line's, on its first cell, and its own. */
function Flagged({
  id,
  cell,
  flag,
  children,
}: {
  id: string;
  cell: LineCell;
  flag: EditFlag | null;
  children: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-start gap-1.5">
      {flag === null ? null : <LineFlag flag={flag} noteId={lineNoteId(id)} />}
      {cell.flag === null ? null : (
        <LineFlag flag={cell.flag} noteId={cellNoteId(id, cell.column)} />
      )}
      {/* Where its line writes: the cursor goes here, not to the mark before it. */}
      <span className="min-w-0 flex-1" data-edit={cell.isWritten ? "" : undefined}>
        {children}
      </span>
    </span>
  );
}

/** The trash, hidden until the row is hovered: a trash can lit up on each of twenty lines is
 *  twenty times the invitation to delete something by accident. Under a finger it is lit: unseen,
 *  it would still answer. */
function RemoveCell({
  words,
  isRemovable,
  isReached,
  mark,
  onRemove,
}: {
  words: UiCopy;
  isRemovable: boolean;
  /** `Tab` stops on it. Only the row holding the tab stop offers its trash; the others are
   *  reached with the arrows first. */
  isReached: boolean;
  mark: string;
  onRemove: () => void;
}) {
  if (!isRemovable) return null;
  return (
    <td className={`w-0 py-1 pr-2 pl-1 align-middle ${mark}`}>
      <span
        className="flex opacity-0 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 group-focus-visible/row:opacity-100 focus-within:opacity-100 touch:opacity-100"
        onClick={(event) => event.stopPropagation()}
      >
        <RemoveLine words={words} tabIndex={isReached ? undefined : -1} onRemove={onRemove} />
      </span>
    </td>
  );
}
