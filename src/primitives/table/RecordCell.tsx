"use client";

import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { sameFields, sameProps } from "@sincpro/web-ui/foundations/sameContent";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { Switch } from "@sincpro/web-ui/primitives/choice/Switch";
import { CellCopy } from "@sincpro/web-ui/primitives/table/CellCopy";
import { EditableCell } from "@sincpro/web-ui/primitives/table/CellEditor";
import { columnFormat, type DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import { SelectBox, Td } from "@sincpro/web-ui/primitives/table/Table";
import type { BranchPlace } from "@sincpro/web-ui/primitives/table/tableEntries";
import type { CellPlace } from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import type { CopyOutcome } from "@sincpro/web-ui/primitives/value/useCopyText";
import { YesNo } from "@sincpro/web-ui/primitives/value/YesNo";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  A RECORD'S CELL — first what it SAYS, then how it is drawn.
 *
 *  Context: a column answers with functions of the row (`cell`, `text`, `tone`, `note`,
 *  `edit.when`). They are asked on every render of the table — any of them may close over
 *  something that changed — and what they answer is written down (`CellContent`). A row whose
 *  cells say what they said is not drawn again: asking is a hundredth of what drawing costs.
 * ==================================================================== */

type ValueChange = (row: string, column: string, next: boolean) => void;

/** What a cell can do besides being read: copied, changed in place, or nothing. */
type CellUse = "none" | "copy" | "edit";

/** All that is drawn of a cell. Nothing here is run: what a press does, the row has by id. */
export type CellContent = {
  /** The column's id. */
  readonly column: string;
  readonly header: string;
  readonly content: ReactNode;
  readonly tone: Tone | undefined;
  /** Why it is painted, on hover. */
  readonly note: string | undefined;
  readonly numeric: boolean;
  readonly mono: boolean;
  readonly use: CellUse;
  /** The id of its editor, while it is the one open. */
  readonly editor: string | undefined;
  readonly place: CellPlace | undefined;
  /** Where the row is in its tree: only in the column that carries the arrow. */
  readonly branch: BranchPlace | undefined;
};

/** Whether two cells are drawn the same. */
export function sameCell(one: CellContent, other: CellContent): boolean {
  return sameProps(one, other, { branch: sameFields });
}

/** What the table knows of a cell that its column does not. */
export type CellSetting = {
  readonly words: UiCopy;
  /** The record's id. */
  readonly row: string;
  /** The cells of the table are copied, unless their column says otherwise. */
  readonly copyable: boolean;
  readonly editor: string | undefined;
  readonly place: CellPlace | undefined;
  readonly branch: BranchPlace | undefined;
  /** A yes/no was changed from the list. */
  readonly onValueChange: ValueChange;
};

/** Asks a column what its cell says of a record. */
export function cellContentOf<T>(
  column: DataColumn<T>,
  item: T,
  { words, row, copyable, editor, place, branch, onValueChange }: CellSetting,
): CellContent {
  const tone = column.tone?.(item);
  const isTag = column.look === "tag" && tone !== undefined;
  const value = contentOf(column, item, words, row, onValueChange);
  const isEditable = column.edit !== undefined && column.edit.when?.(item) !== false;
  return {
    column: column.id,
    header: column.header,
    content: isTag ? <Tag tone={tone}>{value}</Tag> : value,
    tone: isTag ? undefined : tone,
    note: column.note?.(item),
    numeric: column.numeric === true,
    mono: column.mono === true,
    use: isEditable ? "edit" : copyable && column.copy !== false ? "copy" : "none",
    editor,
    place,
    branch,
  };
}

/** What a cell shows: its `cell`; without one, how it READS (`text`); only then the raw
 *  value — which is the sort key, «posted» and not «publicada». A boolean reads as yes / no. */
function contentOf<T>(
  column: DataColumn<T>,
  item: T,
  words: UiCopy,
  row: string,
  onValueChange: ValueChange,
): ReactNode {
  if (column.cell !== undefined) return column.cell(item);
  if (column.text !== undefined) return column.text(item);
  const value = column.value(item);
  if (value === null) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number") {
    /* A number is written the way the column writes its numbers — the same way its footer and
       its piles write them —, so a cell, its pile and the total never disagree on decimals. */
    return (
      columnFormat(column, words.locale)?.(value) ?? numberFormat(words.locale).format(value)
    );
  }
  const { look = "word", onToggle, when } = column.yesNo ?? {};
  if (look !== "checkbox" && look !== "switch") return <YesNo value={value} look={look} />;
  if (onToggle === undefined || when?.(item) === false) {
    return <YesNo value={value} look="check" />;
  }
  return (
    <YesNoToggle
      look={look}
      value={value}
      label={column.header}
      row={row}
      column={column.id}
      onValueChange={onValueChange}
    />
  );
}

/** A yes/no that is changed from the list, without opening the record: its press stays in the
 *  cell — the row opens its record on a click. */
function YesNoToggle({
  look,
  value,
  label,
  row,
  column,
  onValueChange,
}: {
  look: "checkbox" | "switch";
  value: boolean;
  label: string;
  row: string;
  column: string;
  onValueChange: ValueChange;
}) {
  const Control = look === "checkbox" ? SelectBox : Switch;
  return (
    <span className="inline-flex" onClick={(event) => event.stopPropagation()}>
      <Control
        label={label}
        checked={value}
        onChange={(next) => onValueChange(row, column, next)}
      />
    </span>
  );
}

/** A cell as it is drawn: what it says, and around it what can be done with it. */
export function RecordCell({
  cell,
  words,
  copied,
  onCopy,
  onEdit,
  onBranchToggle,
}: {
  cell: CellContent;
  words: UiCopy;
  /** How the last press on its copy button went, while it is said. */
  copied: CopyOutcome | undefined;
  onCopy: (shown: () => string) => void;
  onEdit: (cell: HTMLElement) => void;
  onBranchToggle: () => void;
}) {
  const { header, content, numeric, use, branch } = cell;
  const shown =
    use === "edit" ? (
      <EditableCell
        label={fillCopy(words.inlineEdit.editCell, { column: header })}
        numeric={numeric}
        editor={cell.editor}
        onEdit={onEdit}
      >
        {content}
      </EditableCell>
    ) : use === "copy" ? (
      <CellCopy
        label={
          copied === undefined
            ? fillCopy(words.copyable.field, { label: header })
            : words.copyable[copied]
        }
        outcome={copied}
        numeric={numeric}
        onCopy={onCopy}
      >
        {content}
      </CellCopy>
    ) : (
      content
    );
  return (
    <Td
      numeric={numeric}
      mono={cell.mono}
      tone={cell.tone}
      title={cell.note}
      place={cell.place}
    >
      {branch === undefined ? (
        shown
      ) : (
        <Branch branch={branch} words={words} onToggle={onBranchToggle}>
          {shown}
        </Branch>
      )}
    </Td>
  );
}

/** The cell that says where a row of a tree is: its indentation, the arrow that opens what it
 *  holds, and what the column says. A row that holds nothing keeps the arrow's place, so the
 *  names of a level line up; a name in two lines stays beside its arrow. */
function Branch({
  branch,
  words,
  onToggle,
  children,
}: {
  branch: BranchPlace;
  words: UiCopy;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <span
      data-ui="table.branch"
      data-depth={branch.depth}
      className="flex min-w-0 items-start gap-1"
      style={
        branch.depth === 0
          ? undefined
          : { paddingLeft: `calc(var(--spacing-indent) * ${branch.depth})` }
      }
    >
      {branch.depth === 0 ? null : (
        <span className="sr-only">
          {fillCopy(words.table.level, { level: String(branch.depth + 1) })}
        </span>
      )}
      {branch.holds ? (
        <button
          type="button"
          aria-expanded={branch.open}
          aria-label={words.table.branch}
          aria-keyshortcuts="ArrowLeft ArrowRight"
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
          /* The keys of every tree: → opens, ← closes. */
          onKeyDown={(event) => {
            if (event.key !== (branch.open ? "ArrowLeft" : "ArrowRight")) return;
            event.preventDefault();
            onToggle();
          }}
          className="hit-target inline-flex size-5 shrink-0 items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
        >
          <ChevronRight
            className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
              branch.open ? "rotate-90" : ""
            }`}
            strokeWidth={2}
            aria-hidden
          />
        </button>
      ) : (
        <span className="size-5 shrink-0" aria-hidden />
      )}
      <span className="min-w-0 flex-1">{children}</span>
    </span>
  );
}
