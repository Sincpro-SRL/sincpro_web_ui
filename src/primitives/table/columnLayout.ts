/* ==================================================================== *
 *  COLUMN LAYOUT — how a person left the columns of a table: their order, their widths and
 *  which ones stay while the rest scrolls sideways.
 *
 *  Context: whoever closes the month reads the same list all day, and reads it their way: the
 *  number and the customer fixed, the amount beside them, the notes narrow. It is a VALUE, by
 *  the ids of the columns, and not state inside the table: an application keeps it with the
 *  saved view, and the sheet and the export of the same set read the same order.
 *
 *  It says only what the person CHANGED. A column the code adds next month has no place in it
 *  and appears where the code put it, beside the neighbour it was declared after; one that was
 *  removed is ignored. So a view saved a year ago still opens.
 *
 *  Plain and without `"use client"`: a server that reads the person's layout from a cookie
 *  draws the same columns.
 * ==================================================================== */

export type ColumnLayout = {
  /** The ids in the order the person left them. */
  readonly order?: readonly string[];
  /** Widths in pixels, by id. A column without one takes what its content asks for. */
  readonly widths?: Readonly<Record<string, number>>;
  /** The ones that stay at the left while the rest scrolls. */
  readonly pinned?: readonly string[];
  /** Optional ones the person took off the screen. */
  readonly hidden?: readonly string[];
  /** Optional ones the code starts without (`defaultHidden`) and the person brought. */
  readonly shown?: readonly string[];
};

/** Under this a column says nothing; over it, one column is the screen. */
export const MIN_COLUMN_WIDTH = 48;
export const MAX_COLUMN_WIDTH = 960;
/** What one press of the keyboard widens. */
export const COLUMN_WIDTH_STEP = 16;
/** Where the keyboard starts when nobody gave the column a width yet. */
export const STARTING_COLUMN_WIDTH = 160;

export function clampColumnWidth(width: number): number {
  return Math.round(Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width)));
}

/** Whether the person changed anything. */
export function isArranged(layout: ColumnLayout | undefined): boolean {
  return (
    layout !== undefined &&
    ((layout.order?.length ?? 0) > 0 ||
      (layout.pinned?.length ?? 0) > 0 ||
      (layout.hidden?.length ?? 0) > 0 ||
      (layout.shown?.length ?? 0) > 0 ||
      Object.keys(layout.widths ?? {}).length > 0)
  );
}

/**
 * The columns in the person's order, the pinned ones first. The same array when the layout
 * moves nothing, so whoever memoises by identity keeps what it had.
 */
export function arrangeColumns<T extends { readonly id: string }>(
  columns: readonly T[],
  layout: ColumnLayout | undefined,
): readonly T[] {
  const byId = new Map(columns.map((column) => [column.id, column]));
  const arranged = (layout?.order ?? []).filter(
    (id, at, all) => byId.has(id) && all.indexOf(id) === at,
  );
  if (arranged.length > 0) {
    /* One the layout does not know goes after the neighbour it was declared after. */
    columns.forEach((column, at) => {
      if (arranged.includes(column.id)) return;
      const before = at === 0 ? undefined : columns[at - 1]!.id;
      arranged.splice(before === undefined ? 0 : arranged.indexOf(before) + 1, 0, column.id);
    });
  }
  const ids = arranged.length > 0 ? arranged : columns.map((column) => column.id);
  const pinned = new Set(layout?.pinned ?? []);
  const next = [
    ...ids.filter((id) => pinned.has(id)),
    ...ids.filter((id) => !pinned.has(id)),
  ].map((id) => byId.get(id)!);
  return next.every((column, at) => column === columns[at]) ? columns : next;
}

/**
 * Column `id` in front of `before` (`null` = at the end). A column that lands among the pinned
 * ones is pinned, and one that leaves them is not: the row it was dropped on says where it
 * goes, and a column that jumped back to the other side would read as a broken drag. A pinned
 * one left right after the others is still among them: it only changed places.
 */
export function moveColumn(
  columns: readonly { readonly id: string }[],
  layout: ColumnLayout | undefined,
  id: string,
  before: string | null,
): ColumnLayout {
  const order = arrangeColumns(columns, layout)
    .map((column) => column.id)
    .filter((one) => one !== id);
  const at = before === null ? order.length : order.indexOf(before);
  order.splice(at < 0 ? order.length : at, 0, id);
  const pinned = (layout?.pinned ?? []).filter((one) => one !== id);
  const [previous, next] = [order[order.indexOf(id) - 1], order[order.indexOf(id) + 1]];
  const wasPinned = layout?.pinned?.includes(id) === true;
  const among =
    (next !== undefined && pinned.includes(next)) ||
    (wasPinned && previous !== undefined && pinned.includes(previous));
  return { ...layout, order, pinned: among ? [...pinned, id] : pinned };
}

/** Column `id` fixed at the left, among the ones already there in the order of the columns — or
 *  let go. */
export function pinColumn(
  layout: ColumnLayout | undefined,
  id: string,
  on: boolean,
): ColumnLayout {
  const others = (layout?.pinned ?? []).filter((one) => one !== id);
  return { ...layout, pinned: on ? [...others, id] : others };
}

/** Column `id` as wide as `width` — or, with `null`, as wide as its content asks for. */
export function resizeColumn(
  layout: ColumnLayout | undefined,
  id: string,
  width: number | null,
): ColumnLayout {
  const { [id]: _was, ...others } = layout?.widths ?? {};
  return {
    ...layout,
    widths: width === null ? others : { ...others, [id]: clampColumnWidth(width) },
  };
}
