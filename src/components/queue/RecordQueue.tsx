"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import type { ReactNode } from "react";

/** A lane the application named, in the order it wants them — including one with no record. */
export type QueueCategory = { id: string; label: string };

export type QueueLane<T> = { count?: number; id: string; label: string; items: readonly T[] };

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
  /** Separate from the press target so actions can be real buttons. */
  actions?: (item: T) => ReactNode;
  /** A server position instead of a page-relative index. */
  positionOf?: (item: T) => ReactNode;
  /** The place in the lane. On by default. */
  /** Local lane sizes cover just the loaded page. Server pile counts take precedence. */
  partial?: boolean;
  renderLaneHeader?: (lane: QueueLane<T>) => ReactNode;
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
          : [
              {
                id: pile.path.join("/"),
                label: pile.label,
                count: pile.count,
                items: pile.items,
              },
            ],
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
  actions,
  positionOf,
  numbered = true,
  partial = false,
  renderLaneHeader,
}: RecordQueueProps<T>) {
  const copy = useUiCopy();
  if (set.items.length === 0 && !set.piles?.length) {
    return <Empty sentence={copy.queue.empty} />;
  }
  const lanes = lanesOf(set, categoryOf, categoryLabel, categories, copy.queue.all);
  return (
    <div
      data-ui="record-queue"
      className="grid min-w-0 items-start gap-3 p-3"
      style={{
        gridTemplateColumns:
          "repeat(auto-fit,minmax(min(100%,var(--container-queue-lane)),1fr))",
      }}
    >
      {lanes.map((lane) => (
        <section
          key={lane.id}
          data-ui="record-queue.lane"
          data-key={lane.id}
          className="flex min-w-0 flex-col rounded-ui-queue border border-ui-queue-border bg-surface"
        >
          {renderLane === undefined ? (
            <>
              <header className="flex items-baseline justify-between gap-2 rounded-t-ui-queue border-b border-ui-queue-border bg-ui-queue px-3 py-2">
                {renderLaneHeader ? (
                  renderLaneHeader(lane)
                ) : (
                  <>
                    <h3 className="min-w-0 truncate text-meta font-semibold text-ink">
                      {lane.label}
                    </h3>
                    <span className="text-micro tabular-nums text-muted">
                      {fillCopy(
                        lane.count === undefined && partial
                          ? copy.queue.onPage
                          : copy.queue.count,
                        { count: lane.count ?? lane.items.length },
                      )}
                    </span>
                  </>
                )}
              </header>
              <ol className="flex flex-col divide-y divide-line">
                {lane.items.map((item, at) => {
                  const id = set.keyOf(item);
                  const name = titleOf(item);
                  const Trigger = set.press ? "button" : "div";
                  return (
                    <li key={id}>
                      <div
                        data-ui="record-queue.item"
                        data-key={id}
                        className={`flex w-full min-w-0 items-center gap-2 px-3 py-2 ${set.selection?.has(id) ? "bg-primary/8" : "hover:bg-ground focus-within:bg-ground"}`}
                      >
                        {set.selection === undefined ? null : (
                          <SelectBox
                            checked={set.selection.has(id)}
                            onChange={() => set.selection?.toggle(id)}
                            label={fillCopy(copy.selection.named, { name })}
                          />
                        )}
                        <Trigger
                          type={set.press ? "button" : undefined}
                          className="hit-target flex min-w-0 flex-1 items-start gap-2 text-left"
                          onClick={set.press ? () => set.press?.(item) : undefined}
                        >
                          {numbered ? (
                            <span className="min-w-4 shrink-0 text-left text-meta tabular-nums text-muted">
                              {positionOf ? positionOf(item) : at + 1}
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
                        </Trigger>
                        {actions?.(item)}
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
