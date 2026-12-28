"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import type { EditAdd } from "@sincpro/web-ui/primitives/table/editTypes";
import { Plus } from "lucide-react";
import type { RefObject } from "react";

/** The «add» goes under the grid, as text, not as a button away from it: what is about to happen
 *  is that one more row shows up right here. The hover is the same inset mark as a row: the shell
 *  lines the label up with the cells, and the button itself is the rounded wash. It sits outside
 *  the scroll box, so a table with its own height keeps it in view. A section and a note sit
 *  beside it, quieter: the line is what is added most, so it keeps the lead and the whole free
 *  width. */
export function AddLines({
  button,
  label,
  onAdd,
  adds,
  add,
}: {
  button: RefObject<HTMLButtonElement | null>;
  label: string;
  onAdd: EditAdd["onAdd"] | undefined;
  adds: readonly EditAdd[];
  add: (make: EditAdd["onAdd"]) => void;
}) {
  const look = `rounded-control text-left text-meta transition-colors duration-(--duration-instant) hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary ${byDensity(
    useDensity(),
    "px-3 py-1",
    "px-2 py-0.5",
  )}`;
  return (
    <div data-print="none" className="flex flex-wrap items-center gap-x-1 px-1 py-0.5">
      {onAdd === undefined ? null : (
        <button
          ref={button}
          type="button"
          onClick={() => add(onAdd)}
          className={`flex items-center gap-1.5 text-primary ${look} ${adds.length === 0 ? "w-full" : ""}`}
        >
          <Plus className="size-(--size-icon-sm)" strokeWidth={2.5} aria-hidden />
          {label}
        </button>
      )}
      {adds.map((extra) => (
        <button
          key={extra.label}
          type="button"
          onClick={() => add(extra.onAdd)}
          className={`text-muted hover:text-primary ${look}`}
        >
          {extra.label}
        </button>
      ))}
    </div>
  );
}
