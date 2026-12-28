"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { sameFields, sameProps } from "@sincpro/web-ui/foundations/sameContent";
import {
  type CellContent,
  RecordCell,
  sameCell,
} from "@sincpro/web-ui/primitives/table/RecordCell";
import {
  lateActions,
  type RowAction,
  RowActions,
  sameActions,
} from "@sincpro/web-ui/primitives/table/RowActions";
import type { WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { SelectBox, Td, Tr } from "@sincpro/web-ui/primitives/table/Table";
import type { CellPlace } from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { useCopyText } from "@sincpro/web-ui/primitives/value/useCopyText";
import { ChevronRight } from "lucide-react";
import { memo, type ReactNode, useState } from "react";

/* ==================================================================== *
 *  A RECORD'S ROW — drawn again only when it SAYS something else.
 *
 *  Context: choosing one row, sorting, a parent that draws again for a reason of its own: each
 *  drew every cell of every row, and React keeping the DOM as it was did not make that cheap —
 *  eighty rows of ten columns are thousands of components. The unit is the row and not the cell:
 *  eighty comparisons say «the same» where there were eight hundred, and a row whose record
 *  changed is drawn whole, which is nothing.
 *
 *  What is DRAWN is compared; what is RUN is not here. A row knows its record by id and hands
 *  that to `RowHandlers`, which are one set for the whole table and read its latest functions
 *  when something is pressed. So a screen writes `onRowClick={(row) => …}` on the spot, as
 *  everybody does, and it is never an old one that runs.
 * ==================================================================== */

/** What a press on a row does, by the record's id: the same functions on every render. */
export type RowHandlers = {
  readonly onOpen: (row: string) => void;
  readonly onSelect: (row: string, selected: boolean) => void;
  readonly onDetailToggle: (row: string) => void;
  readonly onBranchToggle: (row: string) => void;
  /** One of the row's actions — or one of its choices, when the action is a menu. */
  readonly onAction: (row: string, action: string, choice?: string) => void;
  /** Change a cell in place, from its button. */
  readonly onEdit: (row: string, column: string, cell: HTMLElement) => void;
  readonly onValueChange: (row: string, column: string, next: boolean) => void;
  /** What a cell copies: what its column says, else what it shows. */
  readonly textToCopy: (row: string, column: string, shown: () => string) => string;
};

/** A cell before the first column: a control over the row and not a value of the record. */
export type LeadControl = "grip" | "check" | "detail";

export type RecordRowProps = {
  id: string;
  cells: readonly CellContent[];
  handlers: RowHandlers;
  /** The cells before the first column, in order, and where each one is. */
  lead: readonly LeadControl[];
  leadPlaces: readonly (CellPlace | undefined)[];
  /** A press on the row opens its record. */
  opens: boolean;
  selected: boolean;
  /** What it holds under it: nothing (`none`, no arrow), or something `open` or `closed`. */
  detail: "none" | "open" | "closed";
  /** The id of the row its detail is drawn in. */
  detailId: string;
  /** The handle it is moved by, and where a dragged row would land (`useRowReorder`). */
  grip: ReactNode;
  line: string | undefined;
  /** `undefined`: the table has no actions, and no column for them. */
  actions: readonly RowAction[] | undefined;
  windowed: WindowedRow | undefined;
};

function DrawnRow({
  id,
  cells,
  handlers,
  lead,
  leadPlaces,
  opens,
  selected,
  detail,
  detailId,
  grip,
  line,
  actions,
  windowed,
}: RecordRowProps) {
  const words = useUiCopy();
  /* One answer for all its cells: only one is pressed at a time. */
  const { outcome, copyText } = useCopyText();
  const [copied, setCopied] = useState<string>();

  const drawLead = (control: LeadControl, place: CellPlace | undefined) => {
    switch (control) {
      case "grip":
        return (
          <Td key={control} fit place={place}>
            {grip}
          </Td>
        );
      case "check":
        return (
          <Td key={control} place={place}>
            <SelectBox
              label={words.selection.row}
              checked={selected}
              onChange={(next) => handlers.onSelect(id, next)}
            />
          </Td>
        );
      case "detail":
        return (
          <Td key={control} fit place={place}>
            {detail === "none" ? null : (
              <DetailToggle
                open={detail === "open"}
                label={words.table.detail}
                controls={detailId}
                onToggle={() => handlers.onDetailToggle(id)}
              />
            )}
          </Td>
        );
    }
  };

  return (
    <Tr
      windowed={windowed}
      selected={selected}
      onClick={
        opens
          ? (event) => {
              /* For React, a window opened from a cell is inside the row. */
              if (event.currentTarget.contains(event.target as Node)) handlers.onOpen(id);
            }
          : undefined
      }
      rowId={lead.includes("grip") ? id : undefined}
      line={line}
    >
      {lead.map((control, at) => drawLead(control, leadPlaces[at]))}
      {cells.map((cell) => (
        <RecordCell
          key={cell.column}
          cell={cell}
          words={words}
          copied={copied === cell.column ? outcome : undefined}
          onCopy={(shown) => {
            setCopied(cell.column);
            copyText(handlers.textToCopy(id, cell.column, shown));
          }}
          onEdit={(button) => handlers.onEdit(id, cell.column, button)}
          onBranchToggle={() => handlers.onBranchToggle(id)}
        />
      ))}
      {actions === undefined ? null : (
        <RowActions
          actions={lateActions(actions, (action, choice) =>
            handlers.onAction(id, action, choice),
          )}
          rowOpens={opens}
        />
      )}
    </Tr>
  );
}

export const RecordRow = memo(DrawnRow, (one, other) =>
  sameProps(one, other, {
    cells: (cells, others) =>
      cells.length === others.length &&
      cells.every((cell, at) => sameCell(cell, others[at] as CellContent)),
    actions: sameActions,
    windowed: sameFields,
  }),
);

/** The arrow that opens a row's detail. The press stays here: the row has its own. */
function DetailToggle({
  open,
  label,
  controls,
  onToggle,
}: {
  open: boolean;
  label: string;
  controls: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      aria-label={label}
      className="inline-flex size-6 items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
    >
      <ChevronRight
        className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
          open ? "rotate-90" : ""
        }`}
        strokeWidth={2}
        aria-hidden
      />
    </button>
  );
}
