"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { FieldBoundary } from "@sincpro/web-ui/foundations/form";
import { pathKey, type Pile, pilePage } from "@sincpro/web-ui/foundations/grouping";
import { bareCell } from "@sincpro/web-ui/primitives/table/bareCell";
import { CellEditorPopover, useCellEdit } from "@sincpro/web-ui/primitives/table/CellEditor";
import {
  arrangeColumns,
  type ColumnLayout,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import {
  AddRecord,
  type DataTableCreate,
  DraftRow,
  useDraftSession,
} from "@sincpro/web-ui/primitives/table/DraftRow";
import { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
import { PileRow } from "@sincpro/web-ui/primitives/table/PileRow";
import { cellContentOf } from "@sincpro/web-ui/primitives/table/RecordCell";
import { type LeadControl, RecordRow } from "@sincpro/web-ui/primitives/table/RecordRow";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import { useRowReorder } from "@sincpro/web-ui/primitives/table/rowReorder";
import { useRowWindow, type WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import type { SortState } from "@sincpro/web-ui/primitives/table/sorting";
import { SelectBox, Table, Th, THead } from "@sincpro/web-ui/primitives/table/Table";
import {
  choiceByRows,
  indentOf,
  isNothing,
  type PileChoice,
  type TableEntry,
} from "@sincpro/web-ui/primitives/table/tableEntries";
import { TotalsRow } from "@sincpro/web-ui/primitives/table/TotalsRow";
import { useColumnLayout } from "@sincpro/web-ui/primitives/table/useColumnLayout";
import { itemOf, useRowHandlers } from "@sincpro/web-ui/primitives/table/useRowHandlers";
import {
  type TableSetProps,
  useTableSet,
} from "@sincpro/web-ui/primitives/table/useTableSet";
import { useCallback, useId, useMemo } from "react";

/* ==================================================================== *
 *  DATATABLE — a set of records, sorted, grouped, chosen, opened and written in.
 *
 *  This file is the FRAME: it asks each question once and puts the answers together.
 *
 *      useTableSet       the order, the groups, the tree, what is open  →  one line after another
 *      useColumnLayout   where the person left each column
 *      useRowWindow      which lines are in view, when there are hundreds
 *      RecordRow …       how each kind of line is drawn
 *
 *  ── Ours, and no engine underneath ──────────────────────────────────
 *
 *  It was built on `@tanstack/react-table`, for the grouping: splitting a set, adding each column
 *  up, folding, and a sort that moves the groups and not the loose rows. Then the set came to be
 *  grouped by whoever keeps the data, drawn as a tree, written in, windowed, and every one of
 *  those went around the engine: what was left to it was putting an array in order. It put it by
 *  a rule of its own — the rows of a table and the same rows as cards came in two orders —, and
 *  it was fifteen kilobytes. One rule now, for every face of a list (`sorting.ts`).
 *
 *  ── Drawn again only where it says something else ───────────────────
 *
 *  Every column answers for every row on every render, which is cheap; a row whose answers are
 *  the ones it had is not drawn again, which is what was dear. So a screen writes its columns,
 *  its actions and its handlers on the spot and memoises nothing. See `RecordRow`.
 * ==================================================================== */

export type DataTableProps<T> = TableSetProps<T> & {
  /** How the person left the columns: their order, their widths and which ones stay at the
   *  left while the rest scrolls. A value the application keeps, with the saved view. */
  columnLayout?: ColumnLayout;
  /** The person changed a width, dragging the edge of a header (a double click gives it back
   *  to its content). With it the edges can be dragged; the order and the pins are changed in
   *  the columns panel (`ColumnsMenu`), which hands over the same value. */
  onColumnLayoutChange?: (next: ColumnLayout) => void;
  onSortChange?: (next: SortState[]) => void;
  /** The chosen rows, by id. */
  selected?: ReadonlySet<string>;
  onSelectedChange?: (next: Set<string>) => void;
  /** Its height in pixels: the table then scrolls on its own, under its header. */
  height?: number;
  onRowClick?: (row: T) => void;
  /** What you do to ONE row without going into it. They are drawn hidden and
   *  show up on the hovered row — see `RowActions.tsx`. */
  rowActions?: (row: T) => readonly RowAction[];
  /** The footer with the aggregate of every column that declared one.
   *
   *  Context: up to now the aggregate only existed INSIDE a group, so an
   *  ungrouped table had no way to say how much it adds up to — and «how much
   *  does it add up to» is the question that makes a table of amounts a report
   *  and not a list. It stays pinned at the bottom: in a four-hundred-row table,
   *  a total you have to scroll to is a total nobody sees. */
  totals?: boolean;
  /** Turns an open pile's page (`1` next, `-1` before): its header then carries a pager —
   *  see `Grouping.onPage`. «Ver N más» stays under the pile. */
  onPage?: (pile: Pile<T>, step: 1 | -1) => void;
  /** A check on each group's band that chooses the group whole. See `PileChoice`. */
  pileChoice?: PileChoice;
  /** Write a new record as a row of the list. See `DraftRow.tsx`. */
  create?: DataTableCreate<T>;
  /** The cells' copy buttons, on by default. `false` takes them off the whole table; a
   *  column turns its own off with `copy: false`. */
  copyable?: boolean;
  /**
   * The records are in an order a person sets by hand (a `sequence`): a grip at the start of
   * each row drags it, Alt + ↑ / ↓ moves it — `EditableTable`'s, the same `useRowReorder`.
   * `before` is the row it lands in front of, `null` the end: one move, true on a page too.
   *
   * Off while grouped (the piles decide the order) and while sorted by a column (a row
   * dropped would jump back to where the sort puts it): the order shown has to be the one
   * being changed.
   */
  onReorder?: (id: string, before: string | null) => void;
};

/** A set of records as a table. See the file's header. */
export function DataTable<T extends object>(props: DataTableProps<T>) {
  const {
    data,
    columns: declared,
    getRowId,
    sort,
    onSortChange,
    detail,
    columnLayout,
    onColumnLayoutChange,
    selected,
    onSelectedChange,
    height,
    onRowClick,
    rowActions,
    totals = false,
    piles,
    onPage,
    pileChoice,
    create,
    copyable = true,
    onReorder,
  } = props;
  const words = useUiCopy();
  const detailsId = useId();
  const columns = useMemo(
    () => arrangeColumns(declared, columnLayout),
    [declared, columnLayout],
  );
  const set = useTableSet({ ...props, columns });
  const { entries, groups, tree, reach, opened } = set;
  const draft = useDraftSession(create);
  const cellEdit = useCellEdit();
  const reorder = useRowReorder({
    order: useMemo(
      () => entries.flatMap((entry) => (entry.kind === "record" ? [entry.id] : [])),
      [entries],
    ),
    onReorder,
    enabled: groups === undefined && tree === undefined && (sort ?? []).length === 0,
  });

  /* What a row has around its values: the controls before the first one, its actions after the
     last. */
  const lead: LeadControl[] = [];
  if (reorder.on) lead.push("grip");
  if (onSelectedChange !== undefined) lead.push("check");
  if (detail !== undefined) lead.push("detail");
  const hasActions = rowActions !== undefined;
  const width = lead.length + columns.length + (hasActions ? 1 : 0);
  const layout = useColumnLayout({
    columns,
    lead: lead.length,
    layout: columnLayout,
    onLayoutChange: onColumnLayoutChange,
  });
  const { places } = layout;

  /* Past a few hundred lines only the ones in view are drawn — see `rowWindow.tsx`. It
     windows what is DRAWN, pile headers included and folded rows left out: that is the
     sequence a person scrolls through. */
  const view = useRowWindow({
    count: entries.length,
    getKey: useCallback((index: number) => entries[index]?.key ?? String(index), [entries]),
  });
  const written = draft.draft === null ? 0 : 1;

  /* The arrows of a tree go in the first column as DECLARED: a balance the person moved to the
     front does not carry them — and with that column hidden, the first one drawn does, or nothing
     could be opened. */
  const wanted = tree?.column ?? declared[0]?.id;
  const branchColumn = (columns.find((column) => column.id === wanted) ?? columns[0])?.id;

  /* Groups counted elsewhere hold a page of their rows: what choosing one means is whoever keeps
     the selection's to say. The ones made here are their rows. */
  const choice =
    pileChoice ??
    (piles !== undefined ||
    groups === undefined ||
    selected === undefined ||
    onSelectedChange === undefined
      ? undefined
      : choiceByRows(groups, getRowId, selected, onSelectedChange));

  const handlers = useRowHandlers({
    entries,
    columns,
    onRowClick,
    rowActions,
    selected,
    onSelectedChange,
    toggleDetail: set.toggleDetail,
    toggleBranch: set.toggleBranch,
    openEditor: cellEdit.start,
  });

  const { edit } = cellEdit;
  const edited = edit === null ? undefined : itemOf(entries, edit.row);
  const editedColumn = columns.find((column) => column.id === edit?.column);
  const editor =
    edited === undefined || editedColumn?.edit?.when?.(edited) === false
      ? undefined
      : editedColumn?.edit;
  if (edit !== null && editor === undefined) cellEdit.drop();

  const drawEntry = (entry: TableEntry<T>, windowed: WindowedRow | undefined) => {
    switch (entry.kind) {
      case "record": {
        const { id, item, branch } = entry;
        return (
          <RecordRow
            key={entry.key}
            id={id}
            words={words}
            cells={columns.map((column, index) =>
              cellContentOf(column, item, {
                words,
                row: id,
                copyable,
                editor:
                  edit?.open === true && edit.row === id && edit.column === column.id
                    ? cellEdit.id
                    : undefined,
                place: places.columns[index],
                branch: column.id === branchColumn ? branch : undefined,
                onValueChange: handlers.onValueChange,
              }),
            )}
            handlers={handlers}
            lead={lead}
            leadPlaces={places.lead}
            opens={onRowClick !== undefined}
            selected={selected?.has(id) === true}
            detail={
              detail === undefined || isNothing(detail(item))
                ? "none"
                : opened.has(id)
                  ? "open"
                  : "closed"
            }
            detailId={`${detailsId}${id}`}
            grip={reorder.on ? reorder.grip(id) : null}
            line={reorder.on ? reorder.line(id) : undefined}
            actions={rowActions?.(item)}
            windowed={windowed}
          />
        );
      }
      case "pile": {
        const { pile, open } = entry;
        const key = pathKey(pile.path);
        return (
          <PileRow
            key={entry.key}
            entry={entry}
            columns={columns}
            lead={lead.length}
            hasActions={hasActions}
            isPinned={layout.pins}
            choice={
              choice === undefined
                ? undefined
                : { state: choice.state(key), toggle: () => choice.toggle(key) }
            }
            page={open ? pilePage(pile, onPage) : null}
            onToggle={
              set.toggleGroup === undefined ? undefined : () => set.toggleGroup?.(key)
            }
            windowed={windowed}
          />
        );
      }
      case "more":
        return (
          <tr key={entry.key} {...windowed}>
            <td
              colSpan={width}
              className="border-b border-line px-3 py-1"
              style={indentOf(entry.depth)}
            >
              <PileFootLine foot={entry.foot} onMore={entry.more} of={entry.of} />
            </td>
          </tr>
        );
      case "reading":
        return (
          <tr key={entry.key} {...windowed}>
            <td
              colSpan={width}
              className="border-b border-line px-3 py-1.5 text-meta text-muted"
              style={indentOf(entry.depth)}
            >
              <span role="status">{words.failed.loading}</span>
            </td>
          </tr>
        );
      case "detail":
        return (
          <tr key={entry.key} {...windowed} id={`${detailsId}${entry.of}`}>
            {/* Under the first column, not under the arrow: it reads as its row's. */}
            <td colSpan={lead.length} className="border-b border-line bg-ground" />
            <td
              colSpan={width - lead.length}
              className="border-b border-line bg-ground px-3 py-3"
            >
              {entry.content}
            </td>
          </tr>
        );
    }
  };

  const table = (
    <Table
      height={height}
      rowCount={view.on ? 1 + entries.length + written + (totals ? 1 : 0) : undefined}
    >
      <THead rowIndex={view.on ? 1 : undefined}>
        {lead.map((control, at) =>
          control === "check" ? (
            <Th key={control} width={36} place={places.lead[at]}>
              <SelectBox
                label={words.selection.all}
                checked={reach.length > 0 && reach.every((id) => selected?.has(id) === true)}
                indeterminate={reach.some((id) => selected?.has(id) === true)}
                onChange={(next) => onSelectedChange?.(new Set(next ? reach : []))}
              />
            </Th>
          ) : (
            /* Over a control and not over data: it carries no name. */
            <td
              key={control}
              {...bareCell(
                "w-0 border-b border-line-strong",
                places.lead[at],
                "sticky z-2 bg-ui-table-head",
              )}
            />
          ),
        )}
        {columns.map((column, index) => (
          <Th
            key={column.id}
            sortKey={column.sortable === false ? undefined : column.id}
            sort={sort}
            onSort={onSortChange}
            numeric={column.numeric}
            width={column.width}
            place={places.headers[index]}
            handle={layout.handle(index)}
          >
            {column.header}
          </Th>
        ))}
        {/* The actions column carries no label: naming a column that is empty
            until the pointer arrives is labelling the void. */}
        {hasActions ? <td className="w-px border-b border-line-strong" /> : null}
      </THead>

      <tbody ref={view.body.ref} {...reorder.body}>
        {/* ONE flat list of keyed rows: arrays nested per slot would be matched by
            POSITION, and every scroll would remount every row — focus and open editors
            with it. Before each one, what is not drawn between it and the one above: the
            rows over the view, and the gap before a row kept only because it has the focus. */}
        {view.rows.flatMap(({ index, start }, at) => {
          const entry = entries[index];
          if (entry === undefined) return [];
          return [
            view.pad(view.rows[at - 1]?.end ?? 0, start, width, `\u0000pad${index}`),
            drawEntry(entry, view.windowed(index)),
          ];
        })}
        {view.tail(width)}
        {draft.draft === null ? null : (
          <DraftRow
            draft={draft.draft}
            session={draft}
            columns={columns}
            places={places}
            hasActions={hasActions}
          />
        )}
      </tbody>

      {totals ? (
        <TotalsRow
          rows={data}
          columns={columns}
          places={places}
          hasActions={hasActions}
          rowIndex={view.on ? 2 + entries.length + written : undefined}
        />
      ) : null}
    </Table>
  );

  /* The variables the columns are drawn with, on a box that takes no place of its own. */
  const arranged =
    columnLayout === undefined && onColumnLayoutChange === undefined ? (
      table
    ) : (
      <div className="contents" {...layout.box}>
        {table}
      </div>
    );

  return (
    <FieldBoundary>
      {create === undefined ? (
        arranged
      ) : (
        <div className="flex min-w-0 flex-col">
          {arranged}
          <AddRecord session={draft} label={create.label ?? words.table.add} />
        </div>
      )}
      {edit === null || edited === undefined || editor === undefined ? null : (
        <CellEditorPopover
          id={cellEdit.id}
          label={fillCopy(words.inlineEdit.editCell, { column: editedColumn?.header ?? "" })}
          cell={cellEdit.cell}
          numeric={editedColumn?.numeric === true}
          open={edit.open}
          onClose={cellEdit.close}
          editor={(done) => editor.render(edited, done)}
        />
      )}
    </FieldBoundary>
  );
}
