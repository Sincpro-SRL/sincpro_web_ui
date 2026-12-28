"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";

/** The box that chooses a record of a set, named by it: «Elegir Ferretería Sur». Nothing while
 *  the set is not chosen from, so whoever draws the record does not ask. */
export function RecordSelectBox<T>({
  set,
  item,
  name,
}: {
  set: ListSet<T>;
  item: T;
  name: string;
}) {
  const copy = useUiCopy();
  const { selection } = set;
  if (selection === undefined) return null;
  const id = set.keyOf(item);
  return (
    <SelectBox
      checked={selection.has(id)}
      onChange={() => selection.toggle(id)}
      label={fillCopy(copy.selection.named, { name })}
    />
  );
}
