"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import {
  flipSort,
  moveSort,
  type SortState,
  type SortValue,
} from "@sincpro/web-ui/primitives/table/sorting";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, GripVertical, Plus, X } from "lucide-react";
import {
  Button as AriaButton,
  GridList,
  GridListItem,
  useDragAndDrop,
} from "react-aria-components";

export type SortField<T = unknown> = {
  field: string;
  label: string;
  /**
   * What value it is sorted by, when the BROWSER sorts.
   *
   * Absent = it already comes sorted from where it came. It is the same split the
   * grouping has with `piles`: a set the server paginates cannot be
   * sorted here —sorting twelve rows out of a hundred and eighty-seven gives a false
   * order— so there the order travels in the read and this only reflects it.
   */
  value?: (item: T) => SortValue;
  /** What «ascendente» means for this field. Without this, «ascendente».
   *  A date ascends from old to new and an amount from small to large, and
   *  saying so avoids the trial click. */
  ascendingLabel?: string;
  descendingLabel?: string;
  /** @deprecated `ascendingLabel`. */
  ascLabel?: string;
  /** @deprecated `descendingLabel`. */
  descLabel?: string;
};

export type SortPanelProps = {
  /** Which fields it can be sorted by. With none, the control is not drawn. */
  fields: readonly SortField<never>[];
  /** The order, from outside in. Empty is «as they arrived». */
  sort: readonly SortState[];
  onSortChange: (next: SortState[]) => void;
};

/**
 * What the sort menu opens: the order as a list that is dragged, each field with its direction,
 * and the ones left to add.
 *
 * Context: it is `SortMenu`'s, in a chunk of its own fetched when it is OPENED. Dragging — with
 * the mouse, and with the keyboard from the handle (Enter, arrows, Enter), announced — is React
 * Aria's, and it is 30 KB: every list downloaded it for the few people who sort by two fields.
 */
export function SortPanel({ fields, sort, onSortChange }: SortPanelProps) {
  const copy = useUiCopy();
  const fieldOf = (key: string): SortField<never> | undefined =>
    fields.find((one) => one.field === key);
  const labelOf = (key: string) => fieldOf(key)?.label ?? key;

  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": labelOf(String(key)) })),
    onReorder: (event) =>
      onSortChange(
        moveSort(
          sort,
          new Set([...event.keys].map(String)),
          String(event.target.key),
          event.target.dropPosition === "before" ? "before" : "after",
        ),
      ),
  });
  const left = fields.filter((one) => !sort.some((key) => key.key === one.field));

  return (
    <>
      {sort.length === 0 ? (
        <p className="px-1 py-1 text-meta text-muted">{copy.sorting.none}</p>
      ) : (
        <GridList
          aria-label={copy.sorting.label}
          items={sort.map((one, index) => ({ ...one, id: one.key, index }))}
          dragAndDropHooks={dragAndDropHooks}
          className="flex flex-col outline-0"
        >
          {(item) => {
            const field = fieldOf(item.key);
            const name = labelOf(item.key);
            const direction =
              item.direction === "asc"
                ? (field?.ascendingLabel ?? field?.ascLabel ?? copy.sorting.asc)
                : (field?.descendingLabel ?? field?.descLabel ?? copy.sorting.desc);
            const DirectionIcon =
              item.direction === "asc" ? ArrowUpNarrowWide : ArrowDownWideNarrow;
            return (
              <GridListItem
                id={item.id}
                textValue={`${item.index + 1}. ${name}, ${direction}`}
                className="flex min-w-0 items-center gap-1.5 rounded-control px-1 py-1 outline-0 transition-colors duration-(--duration-instant) data-dragging:opacity-50 data-drop-target:bg-primary/8 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-primary data-hovered:bg-ink/4"
              >
                <AriaButton
                  slot="drag"
                  aria-label={fillCopy(copy.sorting.move, { field: name })}
                  className="inline-flex shrink-0 cursor-grab items-center rounded-mark p-0.5 text-muted outline-0 hover:text-ink data-focus-visible:outline-2 data-focus-visible:outline-primary"
                >
                  <GripVertical className="size-(--size-icon-sm)" strokeWidth={2} />
                </AriaButton>
                {/* The first decides; the rest only break its ties — said, not left to
                        the number. */}
                <span className="w-16 shrink-0 text-micro text-muted">
                  {item.index === 0 ? copy.sorting.by : copy.sorting.then}
                </span>
                <span className="min-w-0 flex-1 truncate text-meta text-ink">{name}</span>
                <AriaButton
                  aria-label={`${fillCopy(copy.sorting.flip, { field: name })}: ${direction}`}
                  onPress={() => onSortChange(flipSort(sort, item.index))}
                  className="inline-flex shrink-0 items-center gap-1 rounded-mark px-1 py-0.5 text-micro text-primary outline-0 hover:bg-primary/8 data-focus-visible:outline-2 data-focus-visible:outline-primary"
                >
                  <DirectionIcon
                    className="size-(--size-icon-sm)"
                    strokeWidth={2}
                    aria-hidden
                  />
                  {direction}
                </AriaButton>
                <AriaButton
                  aria-label={fillCopy(copy.sorting.remove, { field: name })}
                  onPress={() =>
                    onSortChange(sort.filter((_, index) => index !== item.index))
                  }
                  className="inline-flex shrink-0 items-center rounded-mark p-0.5 text-muted outline-0 hover:bg-ink/6 hover:text-ink data-focus-visible:outline-2 data-focus-visible:outline-primary"
                >
                  <X className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
                </AriaButton>
              </GridListItem>
            );
          }}
        </GridList>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
        {left.length === 0 ? (
          <span />
        ) : (
          <Menu
            label={copy.sorting.add}
            icon={Plus}
            variant="text"
            chevron={false}
            width="sm"
            groups={[{ options: left.map((one) => ({ id: one.field, label: one.label })) }]}
            onSelect={(id) => onSortChange([...sort, { key: id, direction: "asc" }])}
          />
        )}
        {sort.length === 0 ? null : (
          <AriaButton
            onPress={() => onSortChange([])}
            className="rounded-mark px-1.5 py-0.5 text-micro text-muted outline-0 hover:bg-ink/6 hover:text-ink data-focus-visible:outline-2 data-focus-visible:outline-primary"
          >
            {copy.sorting.clear}
          </AriaButton>
        )}
      </div>
    </>
  );
}
