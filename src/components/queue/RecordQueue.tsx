"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { GroupHeader } from "@sincpro/web-ui/components/listing/Row";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import {
  pathKey,
  type Pile,
  pileFoot,
  pilePage,
  pilesFoot,
} from "@sincpro/web-ui/foundations/grouping";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
import { PilePager } from "@sincpro/web-ui/primitives/table/PilePager";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { ChevronRight } from "lucide-react";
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
  /** Local lane sizes cover just the loaded page. Server pile counts take precedence. */
  partial?: boolean;
  renderLaneHeader?: (lane: QueueLane<T>) => ReactNode;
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
  const rowsOf = (lane: QueueLane<T>, offset: number) => (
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
                    {positionOf ? positionOf(item) : at + 1 + offset}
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
                      <span className="truncate text-micro text-muted">{metaOf(item)}</span>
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
  );

  // A closed parent may have no children in memory yet. Keep the same
  // section and disclosure when the server supplies the next level.
  const level = (parent: Pile<T> | null): ReactNode => {
    const piles = parent?.piles ?? set.piles;
    const foot = piles && pilesFoot(parent, piles, set.pilesPaging);
    return (
      <div
        data-ui={parent ? "record-queue.groups" : "record-queue"}
        className="grid min-w-0 items-start gap-3 p-3"
        style={{
          gridTemplateColumns:
            "repeat(auto-fit,minmax(min(100%,var(--container-queue-lane)),1fr))",
        }}
      >
        {piles?.length
          ? piles.map((pile) =>
              laneOf(
                {
                  id: pile.path.join("/"),
                  label: pile.label,
                  count: pile.count,
                  items: pile.items,
                },
                pile,
              ),
            )
          : lanesOf(set, categoryOf, categoryLabel, categories, copy.queue.all).map((lane) =>
              laneOf(lane),
            )}
        {foot && (
          <div className="col-span-full">
            <PileFootLine
              foot={foot}
              of="piles"
              onMore={() => set.pilesPaging?.onMorePiles?.(parent)}
            />
          </div>
        )}
      </div>
    );
  };

  const laneOf = (lane: QueueLane<T>, pile?: Pile<T>): ReactNode => {
    const open = !pile || set.isOpen(pile);
    const toggle = pile && set.toggle ? () => set.toggle?.(pile) : undefined;
    const page = pile && open ? pilePage(pile, set.page) : null;
    // Keep the disclosure in the same DOM node as the pager appears and
    // disappears. Otherwise expanding a group drops keyboard focus.
    const pager = set.page ? <>{page && <PilePager page={page} />}</> : null;
    // A page-only source already reports the window in the header.
    const foot = pile && open && (!page || set.more) ? pileFoot(pile, !!set.more) : null;
    const branch = pile && pile.piles.length > 0;
    return (
      <section
        key={pile ? pathKey(pile.path) : lane.id}
        data-ui="record-queue.lane"
        data-key={lane.id}
        className={`flex min-w-0 flex-col rounded-ui-queue border border-ui-queue-border bg-surface ${branch ? "col-span-full" : ""}`}
      >
        {branch || renderLane === undefined ? (
          <>
            {pile && (branch || !renderLaneHeader) ? (
              <GroupHeader
                label={lane.label}
                count={lane.count}
                detail={pile.detail}
                open={open}
                onToggle={toggle}
                pager={pager}
              />
            ) : (
              <header className="flex items-baseline justify-between gap-2 rounded-t-ui-queue border-b border-ui-queue-border bg-ui-queue px-3 py-2">
                {renderLaneHeader ? (
                  <>
                    {toggle && (
                      <button
                        type="button"
                        className="hit-target shrink-0 self-center"
                        aria-label={lane.label}
                        aria-expanded={open}
                        onClick={toggle}
                      >
                        <ChevronRight
                          aria-hidden
                          className={`size-(--size-icon-sm) ${open ? "rotate-90" : ""}`}
                        />
                      </button>
                    )}
                    {renderLaneHeader(lane)}
                    {pager}
                  </>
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
            )}
            {!open ? null : branch ? level(pile) : rowsOf(lane, pile?.from ?? 0)}
            {foot && pile && (
              <div className="border-t border-line px-3 py-2">
                <PileFootLine foot={foot} onMore={() => set.more?.(pile)} />
              </div>
            )}
          </>
        ) : (
          renderLane(lane)
        )}
      </section>
    );
  };
  return level(null);
}
