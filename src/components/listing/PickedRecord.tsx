"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { RecordSelectBox } from "@sincpro/web-ui/components/listing/RecordSelectBox";
import { Button } from "@sincpro/web-ui/primitives/button/Button";

/** The record picked on a drawing or a map, under it: its whole name, and what can be done with
 *  it — choose it, place it where there is room, look at it, open it. A mark on a surface is too
 *  small for four gestures; the keyboard reaches them here. */
export function PickedRecord<T>({
  set,
  item,
  name,
  words,
  onPlace,
}: {
  set: ListSet<T>;
  item: T;
  name: string;
  words: { place: string; peek: string; open: string };
  /** Puts it somewhere on the surface — while it has no place there. */
  onPlace?: () => void;
}) {
  return (
    <div
      role="group"
      aria-label={name}
      className="flex flex-wrap items-center gap-2 border-t border-line pt-2"
    >
      <span className="min-w-0 flex-1 text-meta font-semibold wrap-anywhere text-ink">
        {name}
      </span>
      <RecordSelectBox set={set} item={item} name={name} />
      {onPlace === undefined ? null : (
        <Button role="secondary" size="sm" onClick={onPlace}>
          {words.place}
        </Button>
      )}
      {set.peek === undefined ? null : (
        <Button role="ghost" size="sm" onClick={() => set.peek?.(item)}>
          {words.peek}
        </Button>
      )}
      {set.open === undefined ? null : (
        <Button role="ghost" size="sm" onClick={() => set.open?.(item)}>
          {words.open}
        </Button>
      )}
    </div>
  );
}
