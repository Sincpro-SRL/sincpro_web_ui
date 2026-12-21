"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import type { ReactNode } from "react";

/** A lane the application named, in the order it wants them — including one with no record. */
export type QueueCategory = { id: string; label: string };

export type QueueLane<T> = { id: string; label: string; items: readonly T[] };

export type RecordQueueProps<T> = {
  set: ListSet<T>;
  titleOf: (item: T) => string;
  /** The lane a record waits in: its stage, its priority, its counter. Without it, and
   *  without piles on the set, every record waits in one lane. */
  categoryOf?: (item: T) => string;
  categoryLabel?: (id: string) => string;
  /** The lanes, in this order. A lane with no record still shows. Records whose category
   *  is not listed wait in a lane of their own, after these. */
  categories?: readonly QueueCategory[];
  metaOf?: (item: T) => string;
  /** What the cell draws beside the name — a tag, a figure. */
  render?: (item: T) => ReactNode;
  /** The whole item, replacing the name, the meta and `render`. Press and selection stay. */
  renderItem?: (item: T, place: { at: number; lane: string }) => ReactNode;
  /** The whole lane, replacing the header and the list. */
  renderLane?: (lane: QueueLane<T>) => ReactNode;
  /** The place in the lane. On by default. */
  numbered?: boolean;
};

function lanesOf<T>(
  set: ListSet<T>,
  categoryOf: ((item: T) => string) | undefined,
  categoryLabel: ((id: string) => string) | undefined,
  categories: readonly QueueCategory[] | undefined,
  fallback: string,
): QueueLane<T>[] {
  if (set.piles !== null && set.piles.length > 0) {
    const leaves = (piles: NonNullable<ListSet<T>["piles"]>): QueueLane<T>[] =>
      piles.flatMap((pile) =>
        pile.piles.length > 0
          ? leaves(pile.piles)
          : [{ id: pile.path.join("/"), label: pile.label, items: pile.items }],
      );
    return leaves(set.piles);
  }
  if (categoryOf === undefined) {
    return [{ id: "all", label: fallback, items: set.items }];
  }
  const groups = new Map<string, T[]>();
  const seen: string[] = [];
  for (const item of set.items) {
    const id = categoryOf(item);
    const group = groups.get(id);
    if (group === undefined) {
      seen.push(id);
      groups.set(id, [item]);
    } else group.push(item);
  }
  const labelOf = (id: string) =>
    categories?.find((one) => one.id === id)?.label ?? categoryLabel?.(id) ?? id;
  if (categories === undefined) {
    return seen.map((id) => ({
      id,
      label: labelOf(id),
      items: groups.get(id) ?? [],
    }));
  }
  const listed = new Set(categories.map((one) => one.id));
  return [
    ...categories.map((one) => ({
      id: one.id,
      label: one.label,
      items: groups.get(one.id) ?? [],
    })),
    ...seen
      .filter((id) => !listed.has(id))
      .map((id) => ({
        id,
        label: labelOf(id),
        items: groups.get(id) ?? [],
      })),
  ];
}

/**
 * A queue of the set: records waiting, categorized into lanes. The order inside a lane is
 * the set's. A press follows the same `ListSet` rule as a row.
 *
 * Context: a working queue is a collection of records, not a kiosk number. The list
 * already searched, sorted and grouped; this face only draws those records as a line
 * per category. A framework maps an entity field onto `categoryOf` and `categories`.
 */
export function RecordQueue<T>({
  set,
  titleOf,
  categoryOf,
  categoryLabel,
  categories,
  metaOf,
  render,
  renderItem,
  renderLane,
  numbered = true,
}: RecordQueueProps<T>) {
  const copy = useUiCopy();
  if (set.items.length === 0) {
    return <Empty sentence={copy.queue.empty} />;
  }
  const lanes = lanesOf(set, categoryOf, categoryLabel, categories, copy.queue.all);
  return (
    <div data-ui="record-queue" className="flex min-w-0 gap-3 overflow-x-auto p-3">
      {lanes.map((lane) => (
        <section
          key={lane.id}
          data-ui="record-queue.lane"
          data-key={lane.id}
          className="flex w-(--container-queue-lane) shrink-0 flex-col gap-2 rounded-ui-queue border border-ui-queue-border bg-ui-queue p-2"
        >
          {renderLane === undefined ? (
            <>
              <header className="flex items-baseline justify-between gap-2 px-1">
                <h3 className="min-w-0 truncate text-meta font-semibold text-ink">
                  {lane.label}
                </h3>
                <span className="text-micro tabular-nums text-muted">
                  {fillCopy(copy.queue.count, { count: lane.items.length })}
                </span>
              </header>
              <ol className="flex flex-col gap-1">
                {lane.items.map((item, at) => {
                  const id = set.keyOf(item);
                  const name = titleOf(item);
                  return (
                    <li key={id}>
                      <div
                        data-ui="record-queue.item"
                        data-key={id}
                        className="flex w-full min-w-0 items-start gap-2 rounded-control border border-line bg-surface px-2 py-2 hover:border-line-strong"
                      >
                        {set.selection === undefined ? null : (
                          <SelectBox
                            checked={set.selection.has(id)}
                            onChange={() => set.selection?.toggle(id)}
                            label={fillCopy(copy.selection.named, { name })}
                          />
                        )}
                        <button
                          type="button"
                          className="hit-target flex min-w-0 flex-1 items-start gap-2 text-left"
                          onClick={() => set.press?.(item)}
                        >
                          {numbered ? (
                            <span className="w-5 shrink-0 text-micro tabular-nums text-muted">
                              {at + 1}
                            </span>
                          ) : null}
                          {renderItem === undefined ? (
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="min-w-0 flex-1 truncate text-meta font-medium text-ink">
                                  {name}
                                </span>
                                {render?.(item)}
                              </span>
                              {metaOf === undefined ? null : (
                                <span className="truncate text-micro text-muted">
                                  {metaOf(item)}
                                </span>
                              )}
                            </span>
                          ) : (
                            renderItem(item, { at, lane: lane.id })
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            renderLane(lane)
          )}
        </section>
      ))}
    </div>
  );
}
