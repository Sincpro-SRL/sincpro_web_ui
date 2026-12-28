"use client";

import { useLatest } from "@sincpro/web-ui/foundations/latest";
import type { DataColumn } from "@sincpro/web-ui/primitives/table/dataColumn";
import type { RecordRowProps } from "@sincpro/web-ui/primitives/table/RecordRow";
import type { RowAction } from "@sincpro/web-ui/primitives/table/RowActions";
import type { TableEntry } from "@sincpro/web-ui/primitives/table/tableEntries";
import { useMemo } from "react";

/** The record of a row, wherever it is in the body. */
export function itemOf<T>(entries: readonly TableEntry<T>[], id: string): T | undefined {
  for (const entry of entries) {
    if (entry.kind === "record" && entry.id === id) return entry.item;
  }
  return undefined;
}

/**
 * What a press on a row runs, as one set of functions that never changes: each finds the record,
 * and what the screen does with it, when it is pressed. See `RecordRow`.
 */
export function useRowHandlers<T>(table: {
  entries: readonly TableEntry<T>[];
  columns: readonly DataColumn<T>[];
  onRowClick: ((row: T) => void) | undefined;
  rowActions: ((row: T) => readonly RowAction[]) | undefined;
  selected: ReadonlySet<string> | undefined;
  onSelectedChange: ((next: Set<string>) => void) | undefined;
  toggleDetail: (id: string) => void;
  toggleBranch: (row: T) => void;
  openEditor: (row: string, column: string, cell: HTMLElement) => void;
}): RecordRowProps["handlers"] {
  const latest = useLatest(table);
  return useMemo(() => {
    const recordOf = (row: string) => itemOf(latest.current.entries, row);
    const columnOf = (id: string) => latest.current.columns.find((one) => one.id === id);
    return {
      onOpen: (row) => {
        const item = recordOf(row);
        if (item !== undefined) latest.current.onRowClick?.(item);
      },
      onSelect: (row, selected) => {
        const next = new Set(latest.current.selected);
        if (selected) next.add(row);
        else next.delete(row);
        latest.current.onSelectedChange?.(next);
      },
      onDetailToggle: (row) => latest.current.toggleDetail(row),
      onBranchToggle: (row) => {
        const item = recordOf(row);
        if (item !== undefined) latest.current.toggleBranch(item);
      },
      onAction: (row, id, choice) => {
        const item = recordOf(row);
        if (item === undefined) return;
        const action = latest.current.rowActions?.(item).find((one) => one.id === id);
        const pressed =
          choice === undefined ? action : action?.menu?.find((one) => one.id === choice);
        pressed?.onSelect();
      },
      onEdit: (row, column, cell) => latest.current.openEditor(row, column, cell),
      onValueChange: (row, column, next) => {
        const item = recordOf(row);
        if (item !== undefined) columnOf(column)?.yesNo?.onToggle?.(item, next);
      },
      textToCopy: (row, column, shown) => {
        const item = recordOf(row);
        const copy = columnOf(column)?.copy;
        return typeof copy === "function" && item !== undefined ? copy(item) : shown();
      },
    };
  }, [latest]);
}
