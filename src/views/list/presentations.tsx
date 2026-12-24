"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import type { ColumnLayout } from "@sincpro/web-ui/primitives/table/columnLayout";
import { type DataColumn, DataTable } from "@sincpro/web-ui/primitives/table/DataTable";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import { type SheetColumn, SheetTable } from "@sincpro/web-ui/primitives/table/SheetTable";
import { treeRows } from "@sincpro/web-ui/primitives/table/treeRows";
import type { SheetEntry } from "@sincpro/web-ui/views/list/derive";
import type { ListGroup, ListSheet, ListViewProps } from "@sincpro/web-ui/views/list/types";
import {
  AppWindow,
  Ellipsis,
  Eye,
  type LucideIcon,
  PanelRight,
  PictureInPicture2,
  SquareArrowOutUpRight,
} from "lucide-react";

/** The icon of each place a record opens — the same as a many2one's (`Picker`). */
const OPEN_ICON: Record<OpenTarget, LucideIcon> = {
  modal: PictureInPicture2,
  peek: Eye,
  page: SquareArrowOutUpRight,
  side: PanelRight,
  window: AppWindow,
};

/**
 * Context: the two presentations whose body is an adapter between the list's vocabulary
 * (one selection that speaks one id at a time, a grouping tree, an index-addressed sequence)
 * and a primitive's (a Set, levels, indexes). They draw nothing of their own — they are
 * `ListView`'s `table` and `sheet` branches, moved out so that file reads as the decision of
 * WHICH presentation, and these as HOW the two grids are fed.
 */

type TableProps<T extends object> = {
  items: readonly T[];
  columns: readonly DataColumn<T>[];
  /** How the person left the columns, when they may arrange them. */
  columnLayout?: ColumnLayout;
  onColumnLayoutChange?: (next: ColumnLayout) => void;
  keyOf: (item: T) => string;
  levels: NonNullable<Parameters<typeof DataTable<T>>[0]["levels"]>;
  group?: ListGroup<T>;
  totals: boolean;
} & Pick<
  ListViewProps<T>,
  | "sort"
  | "onSortChange"
  | "selection"
  | "rowActions"
  | "create"
  | "onReorder"
  | "tree"
  | "detail"
  | "onPeek"
  | "onOpen"
  | "openTargets"
  | "onOpenIn"
> & { rowClick?: "peek" | "open"; onChoose?: (item: T) => void };

/** The table receives EVERYTHING that belongs to the set —sorting, selection, grouping,
 *  which columns are on screen— and not a trimmed down version: that was exactly the trap
 *  this archetype exists to avoid, that switching presentation loses capabilities. */
export function TablePresentation<T extends object>({
  items,
  columns,
  columnLayout,
  onColumnLayoutChange,
  keyOf,
  levels,
  group,
  totals,
  sort,
  onSortChange,
  selection,
  rowActions,
  create,
  onReorder,
  detail,
  tree,
  onPeek,
  onOpen,
  openTargets,
  onOpenIn,
  rowClick = "peek",
  onChoose,
}: TableProps<T>) {
  const copy = useUiCopy();
  const press = onChoose ?? (rowClick === "open" ? (onOpen ?? onPeek) : (onPeek ?? onOpen));
  /* The row's ways in go FIRST among its actions, so they are always the inline ones and
     always in the same place; the domain's actions follow (and fold into ⋯ past two). */
  /* «Abrir en…»: the places not already a way of their own (👁 is the peek, ↗ the page). */
  const elsewhere =
    onOpenIn === undefined
      ? []
      : (openTargets ?? []).filter(
          (to) =>
            !(to === "peek" && onPeek !== undefined) &&
            !(to === "page" && onOpen !== undefined),
        );
  const withOpeners =
    onPeek === undefined && onOpen === undefined && elsewhere.length === 0
      ? rowActions
      : (item: T): readonly RowAction[] => [
          ...(onPeek === undefined
            ? []
            : [
                {
                  id: "peek",
                  label: copy.list.peek,
                  icon: Eye,
                  way: true,
                  onSelect: () => onPeek(item),
                },
              ]),
          ...(onOpen === undefined
            ? []
            : [
                {
                  id: "open",
                  label: copy.list.open,
                  icon: SquareArrowOutUpRight,
                  way: true,
                  onSelect: () => onOpen(item),
                },
              ]),
          ...(elsewhere.length === 0 || onOpenIn === undefined
            ? []
            : [
                {
                  id: "open-in",
                  label: copy.picker.openMore,
                  icon: Ellipsis,
                  way: true,
                  onSelect: () => {},
                  menu: elsewhere.map((to) => ({
                    id: to,
                    label: copy.picker.openIn[to],
                    icon: OPEN_ICON[to],
                    onSelect: () => onOpenIn(item, to),
                  })),
                },
              ]),
          ...(rowActions?.(item) ?? []),
        ];
  /* What can be chosen: what hangs from the records too, folded or not. */
  const inHand =
    tree === undefined || levels.length > 0 ? items : treeRows(items, tree.childrenOf);
  /* Piles counted by whoever keeps the data go through as they are: the table draws those,
     not the ones it would build from the page. */
  return (
    <DataTable
      data={items}
      columns={columns}
      columnLayout={columnLayout}
      onColumnLayoutChange={onColumnLayoutChange}
      getRowId={keyOf}
      sort={sort}
      onSortChange={onSortChange}
      levels={levels.length === 0 ? undefined : levels}
      collapsed={group?.collapsed}
      onGroupToggle={group?.onToggle}
      piles={group?.piles === undefined || levels.length === 0 ? undefined : group.piles}
      onMore={group?.onMore}
      onPage={group?.onPage}
      pilesCount={group?.pilesCount}
      morePiles={group?.morePiles}
      onMorePiles={group?.onMorePiles}
      pileChoice={selection?.groups}
      selected={
        selection === undefined
          ? undefined
          : new Set(inHand.filter((i) => selection.has(keyOf(i))).map(keyOf))
      }
      onSelectedChange={
        selection === undefined
          ? undefined
          : (next: Set<string>) => {
              /* `DataTable` sends the whole set; the view's selection speaks
                 one at a time. It is translated here and not there because the
                 one who knows what changed is the one holding the before and
                 the after. */
              for (const item of inHand) {
                const id = keyOf(item);
                if (next.has(id) !== selection.has(id)) selection.toggle(id);
              }
            }
      }
      totals={totals ? true : undefined}
      rowActions={withOpeners}
      create={create}
      onReorder={onReorder}
      detail={detail}
      tree={tree}
      /* `onPeek` with `onOpen` as a fallback — see the same comment in
         `Listing.tsx`: without peek turned on, a click on the row
         has to open when it is the only thing they declared. */
      onRowClick={press}
    />
  );
}

type SheetProps<T extends object> = {
  spec: ListSheet<T>;
  /** The flattened bands and rows when the set is grouped; `null` when it is not. */
  entries: readonly SheetEntry<T>[] | null;
  ordered: readonly T[];
  group?: ListGroup<T>;
};

/** The sheet receives the set by INDEX and not a ready-made matrix: `SheetTable` is
 *  virtualized precisely so as not to materialize a million rows, and handing it copies
 *  would throw that away.
 *
 *  It groups like the other three —grouping belongs to the SET, not to the presentation—
 *  and the piles enter as rows of another kind, so virtualization is not lost. What it still
 *  lacks is selection: a checkbox per row in a forty-column grid competes with the frozen
 *  row-number column, the one that lets you know which row you are on. */
export function SheetPresentation<T extends object>({
  spec,
  entries,
  ordered,
  group,
}: SheetProps<T>) {
  const copy = useUiCopy();
  /** Which item is at this index of the sheet. With buckets, an index may
   *  be a band and not a row — and then there is no item. Once only, because
   *  the six functions the sheet receives ask the same question. */
  const sheetItemAt = (index: number): T | undefined =>
    entries === null ? ordered[index] : entries[index]?.item;

  return (
    <SheetTable
      columns={spec.columns}
      renderCell={
        spec.renderCell &&
        ((cell) => {
          const item = sheetItemAt(cell.row);
          return item === undefined ? cell.content : spec.renderCell?.(item, cell);
        })
      }
      rows={entries === null ? ordered.length : entries.length}
      value={(index, column, columnIndex) => {
        const item = sheetItemAt(index);
        return item === undefined ? null : spec.cell(item, column, columnIndex);
      }}
      {...(entries === null
        ? {}
        : {
            band: (index: number) => entries[index]?.band,
            foot: (index: number) => entries[index]?.foot,
            ...(group?.onToggle === undefined
              ? {}
              : {
                  onBandToggle: (index: number) => {
                    const key = entries[index]?.band?.key;
                    if (key !== undefined) group.onToggle?.(key);
                  },
                }),
          })}
      tone={
        spec.tone === undefined
          ? undefined
          : (index: number, column: SheetColumn, columnIndex: number) => {
              const item = sheetItemAt(index);
              return item === undefined ? undefined : spec.tone?.(item, column, columnIndex);
            }
      }
      note={
        spec.note === undefined
          ? undefined
          : (index: number, column: SheetColumn, columnIndex: number) => {
              const item = sheetItemAt(index);
              return item === undefined ? undefined : spec.note?.(item, column, columnIndex);
            }
      }
      height={spec.height}
      {...(spec.rowLabel !== undefined
        ? {
            rowLabel: (index: number) => {
              const item = sheetItemAt(index);
              return item === undefined ? "" : (spec.rowLabel?.(item, index) ?? "");
            },
          }
        : entries === null
          ? {}
          : {
              rowLabel: (index: number) => {
                const n = entries[index]?.n;
                return n === undefined ? "" : n.toLocaleString(copy.locale);
              },
            })}
      onCommit={
        spec.onCommit === undefined
          ? undefined
          : (index: number, column: SheetColumn, columnIndex: number, next: string) => {
              const item = sheetItemAt(index);
              if (item !== undefined) spec.onCommit?.(item, column, columnIndex, next);
            }
      }
      editable={
        spec.editable === undefined
          ? undefined
          : (index: number, column: SheetColumn, columnIndex: number) => {
              const item = sheetItemAt(index);
              return item === undefined
                ? false
                : (spec.editable?.(item, column, columnIndex) ?? false);
            }
      }
      onAddRow={spec.onAddRow === undefined || entries !== null ? undefined : spec.onAddRow}
    />
  );
}
