"use client";

import { shownText } from "@sincpro/web-ui/primitives/field/clipboard";
import { CopyTrigger } from "@sincpro/web-ui/primitives/value/Copyable";
import type { CopyOutcome } from "@sincpro/web-ui/primitives/value/useCopyText";
import type { ReactNode } from "react";

/**
 * A cell's value with its copy button — the table's version of a field's (see
 * `primitives/field/clipboard.tsx`): the number of an invoice, a customer's name, an amount,
 * copied without opening the row or selecting by hand.
 *
 * Context: the button appears where the pointer is, or when the cell holds the focus (on a
 * touch screen it is always there), and always takes its room, so nothing in the row moves
 * when it shows. It is not a tab stop — a table of fifty rows would otherwise be fifty
 * presses per column. In a numeric cell it goes BEFORE the figure, so the figures stay
 * aligned on the right edge — which is what makes a column of amounts comparable. It copies
 * what the cell shows («Bs. 4.132,50», not `4132.5`) unless the column says what to copy.
 *
 * It keeps nothing of its own, on purpose: there are eight hundred on a page of eighty rows and
 * one is pressed at a time, so the row answers for all of its cells.
 */
export function CellCopy({
  children,
  label,
  outcome,
  numeric,
  onCopy,
}: {
  children: ReactNode;
  /** The button's name: «Copiar «Cliente»», or how the last press on it went. */
  label: string;
  outcome: CopyOutcome | undefined;
  numeric: boolean;
  /** Pressed. `shown` is what the cell shows, read when it is asked for. */
  onCopy: (shown: () => string) => void;
}) {
  const button = (
    <CopyTrigger
      label={label}
      outcome={outcome}
      tabIndex={-1}
      className="opacity-0 transition-[opacity,color,background-color] duration-(--duration-instant) group-hover/cell:opacity-100 group-focus-within/cell:opacity-100 touch:opacity-100"
      onPress={(pressed) => {
        const cell = pressed.parentElement;
        /* The button is in the cell and is not what it shows: `shownText` leaves it out. */
        onCopy(() => (cell === null ? "" : shownText(cell)));
      }}
    />
  );
  return (
    <span
      className={`group/cell flex w-full min-w-0 items-center gap-1 ${numeric ? "justify-end" : ""}`}
    >
      {numeric ? button : null}
      <span className="min-w-0">{children}</span>
      {numeric ? null : button}
    </span>
  );
}
