"use client";

import {
  type ColumnSpec,
  defaultVisibleIds,
  isRequiredColumn,
  reconcileVisible,
  toggleColumn,
  visibleColumns,
} from "@sincpro/web-ui/components/listing/columnSpecs";
import {
  type ColumnLayout,
  isArranged,
  moveColumn,
  pinColumn,
  resizeColumn,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import { useCallback, useState } from "react";

/**
 * Which FIELDS of a set are on screen.
 *
 * Odoo lists split columns in two: fields without `optional` cannot leave the
 * view; fields with `optional="show"|"hide"` appear in the columns submenu
 * and can be added or removed. ListView and FrameView were inventing that
 * menu each on their own — FrameView let every column hide, ListView had no
 * menu at all — so the same question («may I hide this?») had two answers.
 *
 * This hook is the third knob of a SET, next to `useSetControl` (how I look)
 * and `useSelection` (which rows). Presentation can change; the visible
 * field set stays.
 */

/** The columns arranged by the person: what the columns panel moves, fixes and widens. */
export type ColumnArrange = {
  /** What it is now, for the table (`DataTable layout`) and for whoever keeps it. */
  layout: ColumnLayout;
  onLayoutChange: (next: ColumnLayout) => void;
  /** In front of `before`, `null` = at the end. */
  move: (id: string, before: string | null) => void;
  /** Fixed at the left while the rest scrolls, or let go. */
  pin: (id: string, on: boolean) => void;
  /** As wide as `width` pixels; `null` = as wide as its content. */
  resize: (id: string, width: number | null) => void;
  /** As the code declared them: their order, their widths, no pins, the ones shown. */
  reset: () => void;
};

export type ColumnControl = {
  visibleIds: readonly string[];
  isVisible: (id: string) => boolean;
  isRequired: (id: string) => boolean;
  toggle: (id: string) => void;
  optional: readonly ColumnSpec[];
  required: readonly ColumnSpec[];
  hasOptional: boolean;
  /** The visible set is not the view's default: the person added or took a column away. What
   *  the columns menu marks itself for — a column the view hides by default is not a choice. */
  changed: boolean;
  /** Every column of the set as declared, for a panel that lists them. */
  columns?: readonly ColumnSpec[];
  /** How they are drawn: the person's arrangement, or the fixed one the screen gave. */
  layout?: ColumnLayout;
  /** Present when the person may arrange them (`useColumnControl`'s `arrangeable`). */
  arrange?: ColumnArrange;
};

const AS_DECLARED: ColumnLayout = {};

/* The spec and the rules over it — `defaultVisibleIds`, `reconcileVisible`, `toggleColumn`,
   `visibleColumns` — are plain (`columnSpecs.ts`), without the directive, so a server
   component reads them; re-exported so every path that read them here keeps reading them. */
export type { ColumnSpec };
export {
  defaultVisibleIds,
  isRequiredColumn,
  reconcileVisible,
  toggleColumn,
  visibleColumns,
};

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export function useColumnControl(
  columns: readonly ColumnSpec[],
  options: {
    visibleIds?: readonly string[];
    onVisibleIdsChange?: (ids: readonly string[]) => void;
    /** The person may also order the columns, fix some at the left and change their widths. */
    arrangeable?: boolean;
    /** How they left them, when the application keeps it (with a saved view). Alone it is a
     *  fixed arrangement; with `arrangeable` and no `onLayoutChange`, where each one starts. */
    layout?: ColumnLayout;
    onLayoutChange?: (next: ColumnLayout) => void;
  } = {},
): ColumnControl {
  const signature = columns.map((column) => column.id).join("\0");
  const [owned, setOwned] = useState(() => defaultVisibleIds(columns));
  const [seen, setSeen] = useState(signature);

  const controlled = options.onVisibleIdsChange !== undefined;
  if (signature !== seen) {
    setSeen(signature);
    if (!controlled) setOwned(defaultVisibleIds(columns));
  }

  const raw = controlled ? (options.visibleIds ?? defaultVisibleIds(columns)) : owned;
  const visibleIds = reconcileVisible(columns, raw);
  const setVisible = controlled ? options.onVisibleIdsChange! : setOwned;

  const toggle = useCallback(
    (id: string) => {
      setVisible(toggleColumn(columns, visibleIds, id));
    },
    [columns, visibleIds, setVisible],
  );

  const [ownLayout, setOwnLayout] = useState<ColumnLayout>(options.layout ?? AS_DECLARED);
  /* Another arrangement handed over —another saved view— starts over; the same one written
     again in the next render does not take away what the person moved. */
  const handed = JSON.stringify(options.layout ?? AS_DECLARED);
  const [taken, setTaken] = useState(handed);
  if (handed !== taken) {
    setTaken(handed);
    setOwnLayout(options.layout ?? AS_DECLARED);
  }
  const layout =
    options.onLayoutChange === undefined ? ownLayout : (options.layout ?? AS_DECLARED);
  const setLayout = options.onLayoutChange ?? setOwnLayout;
  const arrangeable = options.arrangeable === true || options.onLayoutChange !== undefined;

  const optional = columns.filter((column) => column.optional === true);
  const required = columns.filter((column) => isRequiredColumn(column));

  return {
    visibleIds,
    isVisible: (id) => visibleIds.includes(id),
    isRequired: (id) => {
      const column = columns.find((one) => one.id === id);
      return column === undefined ? true : isRequiredColumn(column);
    },
    toggle,
    optional,
    required,
    hasOptional: optional.length > 0,
    changed:
      !sameSet(visibleIds, defaultVisibleIds(columns)) || (arrangeable && isArranged(layout)),
    columns,
    layout: arrangeable ? layout : options.layout,
    ...(arrangeable
      ? {
          arrange: {
            layout,
            onLayoutChange: setLayout,
            move: (id, before) => setLayout(moveColumn(columns, layout, id, before)),
            pin: (id, on) => setLayout(pinColumn(layout, id, on)),
            resize: (id, width) => setLayout(resizeColumn(layout, id, width)),
            reset: () => {
              setLayout(AS_DECLARED);
              setVisible(defaultVisibleIds(columns));
            },
          },
        }
      : {}),
  };
}
