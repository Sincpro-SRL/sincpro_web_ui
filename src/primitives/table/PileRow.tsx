"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { PilePage } from "@sincpro/web-ui/foundations/grouping";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { aggregateLabel, type DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import { PilePager } from "@sincpro/web-ui/primitives/table/PilePager";
import type { WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { indentOf, type PileEntry } from "@sincpro/web-ui/primitives/table/tableEntries";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

const PILE_CELL = "border-b border-line bg-ground group-hover/pile:bg-ink/5";

/**
 * A group's header: which value it groups by, how many are inside — what makes it useful without
 * opening it — and what they add up to.
 *
 * Context: it is split where the numbers start. Its name spans the columns up to the first one
 * that sums, and from there each column says what the pile adds up to UNDER itself — Odoo's
 * grouped list. With no column that sums, the name spans the row.
 */
export function PileRow<T>({
  entry: { pile, level, totals, open },
  columns,
  lead,
  hasActions,
  isPinned,
  choice,
  page,
  onToggle,
  windowed,
}: {
  entry: PileEntry<T>;
  columns: readonly DataColumn<T>[];
  /** How many cells a row has before its first column. */
  lead: number;
  /** A row has one more after the last: its actions. */
  hasActions: boolean;
  /** Some column stays at the left while the rest scrolls: the group's name does too. */
  isPinned: boolean;
  /** The check that chooses it whole, when groups are chosen here. */
  choice: { state: boolean | "some"; toggle: () => void } | undefined;
  /** Its pager, when it pages a page at a time: «51–100 / 2.328 ‹ ›». */
  page: PilePage | null;
  /** `undefined`: the application folds it and gave no way to ask. */
  onToggle: (() => void) | undefined;
  windowed: WindowedRow | undefined;
}) {
  const copy = useUiCopy();
  const firstSum = columns.findIndex(
    (column) => column.aggregate !== undefined && column.numeric === true,
  );
  const span =
    firstSum < 0
      ? lead + columns.length + (hasActions ? 1 : 0)
      : Math.max(1, lead + firstSum);
  const summed = firstSum < 0 ? columns.length : span - lead;
  return (
    <tr
      {...windowed}
      data-ui="table.pile"
      /* The whole band opens the pile, not only its words: the button is what the
         keyboard reaches, the row is what the pointer aims at. */
      onClick={onToggle}
      className={onToggle === undefined ? undefined : "group/pile cursor-pointer"}
    >
      <td
        colSpan={span}
        className={`px-3 py-1.5 whitespace-nowrap ${PILE_CELL}`}
        style={indentOf(pile.depth)}
      >
        <span className="flex items-center justify-between gap-3">
          {/* The check and the name, on the left together; the pager on the right. */}
          <span
            className={mergeClasses(
              "inline-flex min-w-0 items-center gap-2",
              isPinned && "sticky left-3",
            )}
          >
            {choice === undefined ? null : (
              <SelectBox
                label={fillCopy(copy.selection.pile, { name: pile.label })}
                checked={choice.state === true}
                indeterminate={choice.state === "some"}
                onChange={choice.toggle}
              />
            )}
            <PileName open={open} onToggle={onToggle}>
              <span className="text-micro font-normal text-muted">{level}</span>
              <span>{pile.label}</span>
              <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro tabular-nums text-muted">
                {numberFormat(copy.locale).format(pile.count)}
              </span>
              {pile.detail === undefined ? null : (
                <span className="text-micro font-normal tabular-nums text-muted">
                  {pile.detail}
                </span>
              )}
            </PileName>
          </span>
          {/* Odoo's pager on the open pile's line: which rows, and the page around. */}
          {page === null ? null : <PilePager page={page} />}
        </span>
      </td>
      {columns.slice(summed).map((column, index) => {
        const total = totals[summed + index] ?? null;
        return (
          <td
            key={column.id}
            className={`px-3 py-1.5 text-meta font-semibold tabular-nums whitespace-nowrap text-ink ${PILE_CELL} ${
              column.numeric === true ? "text-right" : ""
            }`}
          >
            {total === null ? null : aggregateLabel(copy, column, total)}
          </td>
        );
      })}
      {firstSum < 0 || !hasActions ? null : <td className={PILE_CELL} />}
    </tr>
  );
}

/** The group's name: a button that folds it, or only its words when nothing here does. */
function PileName({
  open,
  onToggle,
  children,
}: {
  open: boolean;
  onToggle: (() => void) | undefined;
  children: ReactNode;
}) {
  if (onToggle === undefined) {
    return (
      <span className="inline-flex items-center gap-1.5 text-meta font-medium text-ink">
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      aria-expanded={open}
      className="inline-flex items-center gap-1.5 rounded-control text-meta font-medium text-ink transition-colors duration-(--duration-instant) group-hover/pile:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
    >
      <ChevronRight
        className={`size-(--size-icon-sm) text-muted transition-transform duration-(--duration-instant) ${
          open ? "rotate-90" : ""
        }`}
        strokeWidth={2}
        aria-hidden
      />
      {children}
    </button>
  );
}
