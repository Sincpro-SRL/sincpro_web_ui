"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import type { Pile } from "@sincpro/web-ui/foundations/grouping";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { sameEach, sameProps } from "@sincpro/web-ui/foundations/sameContent";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import {
  type BandContent,
  type BandFigure,
  type CardDetail,
  type LineCell,
  sameFlag,
  sameLineCell,
} from "@sincpro/web-ui/primitives/table/editLine";
import { EditRow } from "@sincpro/web-ui/primitives/table/EditRow";
import type { StackPlace } from "@sincpro/web-ui/primitives/table/editRules";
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
import type { LineState } from "@sincpro/web-ui/primitives/table/LineRow";
import { Fragment, memo, type ReactNode, useId } from "react";

/* ==================================================================== *
 *  THE SAME ROWS AS CARDS — below `--container-handheld`, one under another.
 *
 *      Licencia de usuario adicional                         [trail]
 *      12 × Bs. 120,00 · desc. 10 %                    Bs. 1.296,00
 *
 *  Drawn again only when they say something else, as the rows of the grid (`LineRow`).
 * ==================================================================== */

/** The padding of a card. */
export function useCardPadding(): string {
  return byDensity(useDensity(), "px-3 py-2.5", "px-2 py-1.5");
}

function DrawnCard({
  id,
  words,
  handlers,
  isOperable,
  isEditing,
  isLocked,
  isTabStop,
  isRemovable,
  opensInForm,
  cells,
  places,
  details,
  flag,
}: LineState & {
  /** A press opens the consumer's form instead of writing in the card. */
  opensInForm: boolean;
  cells: readonly LineCell[];
  /** Where each cell goes in the card. */
  places: readonly StackPlace[];
  details: readonly CardDetail[];
  flag: EditFlag | null;
}) {
  const line = useId();
  const padding = useCardPadding();
  const placed = (place: StackPlace) =>
    cells.filter((cell, at) => places[at] === place && !cell.isHidden);
  const cursor = opensInForm ? "cursor-pointer" : isLocked ? "" : "cursor-text";
  return (
    <EditRow
      as="li"
      id={id}
      handlers={handlers}
      isOperable={isOperable}
      isEditing={isEditing}
      isTabStop={isTabStop}
      className={`group/row flex min-w-0 flex-col gap-1 border-b border-line ${padding} ${
        isEditing ? "bg-primary/5" : "hover:bg-ink/4"
      } ${isOperable ? ROW_RING : ""} ${isOperable && !isEditing ? cursor : ""}`}
    >
      <div className="flex min-w-0 items-start gap-2">
        {flag === null ? null : <LineFlag flag={flag} />}
        {cells.map((cell) =>
          cell.flag === null ? null : <LineFlag key={cell.column} flag={cell.flag} />,
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-meta text-ink">
          {placed("title").map((cell) => (
            <div key={cell.column} className="min-w-0">
              {cell.value}
            </div>
          ))}
        </div>
        {placed("trail").map((cell) => (
          <div key={cell.column} className="shrink-0">
            {cell.value}
          </div>
        ))}
        {/* Without hover there is no trash waiting on the row: it shows on the card
            being edited, the one a press already chose. */}
        {isEditing && isRemovable ? (
          <RemoveLine words={words} onRemove={() => handlers.onRemove(id)} />
        ) : null}
      </div>

      {details.length === 0 && !places.includes("amount") ? null : (
        <div className="flex min-w-0 items-baseline gap-3 text-meta">
          <span className="min-w-0 flex-1 text-muted tabular-nums">
            {details.map((detail, at) => (
              <Fragment key={detail.column}>
                {at > 0 ? " · " : null}
                {detail.header === null ? null : `${detail.header} `}
                {detail.content}
              </Fragment>
            ))}
          </span>
          {placed("amount").map((cell) => (
            /* The amount is read by its figure on screen and by its name aloud: a
               lone «Bs. 1.296,00» at the end of a card does not say what it is. */
            <span
              key={cell.column}
              className="shrink-0 text-right font-medium whitespace-nowrap text-ink tabular-nums"
            >
              <span className="sr-only">{cell.header} </span>
              {cell.value}
            </span>
          ))}
        </div>
      )}

      <CardControls
        cells={cells.filter((cell) => cell.isWritten)}
        line={line}
        words={words}
      />
      <CardErrors
        cells={cells.filter((cell) => !cell.isWritten && cell.error !== null)}
        line={line}
      />
    </EditRow>
  );
}

/** A line of the document. */
export const LineCard = memo(DrawnCard, (one, other) =>
  sameProps(one, other, {
    cells: sameEach(sameLineCell),
    details: sameEach(sameProps),
    flag: sameFlag,
  }),
);

/** Each control under the column's name: a cell had the header above it, a card has nothing, and
 *  a number box that does not say what it holds is a guess. The name is drawn for the eye; the
 *  control carries its own label. */
function CardControls({
  cells,
  line,
  words,
}: {
  cells: readonly LineCell[];
  line: string;
  words: UiCopy;
}) {
  if (cells.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-1.5">
      {cells.map((cell) => (
        <div
          key={cell.column}
          data-edit=""
          data-column-id={cell.column}
          className={`flex min-w-0 flex-col gap-1 ${cell.isNumeric ? "" : "col-span-2"}`}
        >
          <span aria-hidden="true" className="text-micro text-muted">
            {cell.header}
          </span>
          <CellControl cell={cell} line={line} words={words} />
          {cell.error === null ? null : <CellError cell={cell} line={line} />}
        </div>
      ))}
    </div>
  );
}

/** What is wrong with the cells that are not a control right now. A control carries its own. */
function CardErrors({ cells, line }: { cells: readonly LineCell[]; line: string }) {
  if (cells.length === 0) return null;
  return (
    <div className="flex flex-col">
      {cells.map((cell) => (
        <CellError key={cell.column} cell={cell} line={line} isUnderCard />
      ))}
    </div>
  );
}

function DrawnBandCard({
  id,
  words,
  handlers,
  isOperable,
  isEditing,
  isTabStop,
  isRemovable,
  band,
  figures,
}: LineState & {
  band: BandContent;
  /** What a section adds up to, in the card's amount. */
  figures: readonly BandFigure[];
}) {
  const padding = useCardPadding();
  const isSection = band.kind === "section";
  return (
    <EditRow
      as="li"
      id={id}
      handlers={handlers}
      isOperable={isOperable}
      isEditing={isEditing}
      isTabStop={isTabStop}
      className={`flex min-w-0 flex-col gap-1.5 border-b border-line ${padding} ${
        isEditing ? "bg-primary/5" : isSection ? "bg-ground" : ""
      } ${isOperable ? ROW_RING : ""}`}
    >
      <div className="flex min-w-0 items-baseline gap-3 text-meta">
        <span
          className={`min-w-0 flex-1 ${isSection ? "font-semibold text-ink" : "text-muted italic"}`}
        >
          {band.text}
        </span>
        {figures.map((figure) => (
          <span key={figure.column} className="shrink-0 font-semibold text-ink tabular-nums">
            {figure.content}
          </span>
        ))}
        {isEditing && isRemovable ? (
          <RemoveLine words={words} onRemove={() => handlers.onRemove(id)} />
        ) : null}
      </div>
      {band.isWritten ? <div data-edit="">{band.control}</div> : null}
    </EditRow>
  );
}

/** A section or a note: the band and, for a section, what it adds up to; its control under it. */
export const BandCard = memo(DrawnBandCard, (one, other) =>
  sameProps(one, other, { band: sameProps, figures: sameEach(sameProps) }),
);

/** The band of a group and, at the right, what its rows add up to in the column that is the
 *  card's amount: the figure under the figures. */
export function PileCard<T>({
  pile,
  amounts,
  totalOf,
}: {
  pile: Pile<T>;
  amounts: readonly EditColumn<T>[];
  totalOf: (column: EditColumn<T>) => ReactNode;
}) {
  const padding = useCardPadding();
  return (
    <li
      className={`flex min-w-0 items-center gap-3 bg-ground text-meta ${padding}`}
      style={pileIndent(pile.depth)}
    >
      <span className="min-w-0 flex-1">
        <PileTag pile={pile} />
      </span>
      {amounts.map((column) => (
        <span key={column.id} className="shrink-0 text-ink tabular-nums">
          {totalOf(column)}
        </span>
      ))}
    </li>
  );
}
