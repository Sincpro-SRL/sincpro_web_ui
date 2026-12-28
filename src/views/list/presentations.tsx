"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import { DataTable } from "@sincpro/web-ui/primitives/table/DataTable";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import { type SheetColumn, SheetTable } from "@sincpro/web-ui/primitives/table/SheetTable";
import { choiceByRows } from "@sincpro/web-ui/primitives/table/tableEntries";
import { holdsRows, treeRows } from "@sincpro/web-ui/primitives/table/treeRows";
import { groupLevelsOf, sheetRowsOf } from "@sincpro/web-ui/views/list/derive";
import type { ListSheet, ListViewProps } from "@sincpro/web-ui/views/list/types";
import type { ListColumns } from "@sincpro/web-ui/views/list/useListColumns";
import { useListOrder } from "@sincpro/web-ui/views/list/useListSet";
import {
  AppWindow,
  Ellipsis,
  Eye,
  type LucideIcon,
  PanelRight,
  PictureInPicture2,
  SquareArrowOutUpRight,
} from "lucide-react";
import { useMemo } from "react";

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
 * and a primitive's (a Set, levels, indexes). They draw nothing of their own — `ListBody` is the
 * decision of WHICH presentation, and these are HOW the two grids are fed.
 */

/** The table receives EVERYTHING that belongs to the set —sorting, selection, grouping,
 *  which columns are on screen— and not a trimmed down version: that was exactly the trap
 *  this archetype exists to avoid, that switching presentation loses capabilities. */
export function TablePresentation<T extends object>({
  list,
  set: { items, piles, keyOf, press, peek, open },
  columns: { control },
  shown,
}: {
  list: ListViewProps<T>;
  set: ListSet<T>;
  columns: ListColumns<T>;
  /** The columns on screen, in the person's order. */
  shown: readonly DataColumn<T>[];
}) {
  const { columns: declared, group, selection, rowActions, tree } = list;
  const isChoosing = list.onChoose !== undefined;
  const openIn = isChoosing ? undefined : list.onOpenIn;
  const levels = useMemo(() => groupLevelsOf(group, declared), [group, declared]);
  const copy = useUiCopy();
  /* The row's ways in go FIRST among its actions, so they are always the inline ones and
     always in the same place; the domain's actions follow (and fold into ⋯ past two). */
  /* «Abrir en…»: the places not already a way of their own (👁 is the peek, ↗ the page). */
  const elsewhere =
    openIn === undefined
      ? []
      : (list.openTargets ?? []).filter(
          (to) =>
            !(to === "peek" && peek !== undefined) && !(to === "page" && open !== undefined),
        );
  const withOpeners =
    peek === undefined && open === undefined && elsewhere.length === 0
      ? rowActions
      : (item: T): readonly RowAction[] => [
          ...(peek === undefined
            ? []
            : [
                {
                  id: "peek",
                  label: copy.list.peek,
                  icon: Eye,
                  way: true,
                  onSelect: () => peek(item),
                },
              ]),
          ...(open === undefined
            ? []
            : [
                {
                  id: "open",
                  label: copy.list.open,
                  icon: SquareArrowOutUpRight,
                  way: true,
                  onSelect: () => open(item),
                },
              ]),
          ...(elsewhere.length === 0 || openIn === undefined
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
                    onSelect: () => openIn(item, to),
                  })),
                },
              ]),
          ...(rowActions?.(item) ?? []),
        ];
  /* What can be chosen: what hangs from the records too, folded or not. */
  const inHand =
    tree === undefined || levels.length > 0 ? items : treeRows(items, tree.childrenOf);
  const selected =
    selection === undefined
      ? undefined
      : new Set(inHand.filter((item) => selection.has(keyOf(item))).map(keyOf));
  /* `DataTable` sends the whole set; the view's selection speaks one at a time. It is translated
     here and not there because the one who knows what changed is the one holding the before and
     the after. */
  const onSelectedChange =
    selection === undefined
      ? undefined
      : (next: Set<string>) => {
          for (const item of inHand) {
            const id = keyOf(item);
            if (next.has(id) !== selection.has(id)) selection.toggle(id);
          }
        };
  /* The groups made here are their rows, all of them in hand. One counted elsewhere brings a page
     of its rows: what choosing it means is whoever keeps the selection's to say. */
  const isCountedHere = piles !== null && group?.piles === undefined;
  const inOrder = useListOrder(list);
  return (
    <DataTable
      data={items}
      columns={shown}
      columnLayout={control.layout}
      onColumnLayoutChange={control.arrange?.onLayoutChange}
      getRowId={keyOf}
      sort={list.sort}
      onSortChange={list.onSortChange}
      /* The list put them in order, for every face at once. */
      sortingMode="server"
      levels={levels.length === 0 ? undefined : levels}
      collapsed={group?.collapsed}
      onGroupToggle={group?.onToggle}
      piles={piles ?? undefined}
      onMore={group?.onMore}
      onPage={group?.onPage}
      pilesCount={group?.pilesCount}
      morePiles={group?.morePiles}
      onMorePiles={group?.onMorePiles}
      pileChoice={
        selection?.groups ??
        (isCountedHere && selected !== undefined && onSelectedChange !== undefined
          ? choiceByRows(piles, keyOf, selected, onSelectedChange)
          : undefined)
      }
      selected={selected}
      onSelectedChange={onSelectedChange}
      totals={list.totals === true ? true : undefined}
      rowActions={withOpeners}
      create={list.create}
      onReorder={isChoosing ? undefined : list.onReorder}
      detail={list.detail}
      tree={
        tree === undefined
          ? undefined
          : {
              ...tree,
              /* As DECLARED: `shown` come in the person's order. */
              column: tree.column ?? declared?.[0]?.id,
              hasChildren: (item) => holdsRows(tree, item),
              childrenOf: (item) => {
                const children = tree.childrenOf(item);
                return children === undefined ? undefined : inOrder(children);
              },
            }
      }
      /* `onPeek` with `onOpen` as a fallback — see the same comment in
         `Listing.tsx`: without peek turned on, a click on the row
         has to open when it is the only thing they declared. */
      onRowClick={press}
    />
  );
}

/** The sheet receives the set by INDEX and not a ready-made matrix: `SheetTable` is
 *  virtualized precisely so as not to materialize a million rows, and handing it copies
 *  would throw that away.
 *
 *  It groups like the other three —grouping belongs to the SET, not to the presentation—
 *  and the piles enter as rows of another kind, so virtualization is not lost. What it still
 *  lacks is selection: a checkbox per row in a forty-column grid competes with the frozen
 *  row-number column, the one that lets you know which row you are on. */
export function SheetPresentation<T extends object>({
  list: { columns, group },
  set: { items: ordered, piles, isOpen },
  spec,
}: {
  list: ListViewProps<T>;
  set: ListSet<T>;
  spec: ListSheet<T>;
}) {
  const copy = useUiCopy();
  /** The flattened bands and rows when the set is grouped; `null` when it is not. */
  const entries = useMemo(
    () => sheetRowsOf(piles, isOpen, columns, group),
    [piles, isOpen, columns, group],
  );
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
                const count = entries[index]?.position;
                return count === undefined ? "" : count.toLocaleString(copy.locale);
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
