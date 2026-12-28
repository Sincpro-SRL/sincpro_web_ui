"use client";

import type { CutsPanelControl } from "@sincpro/web-ui/components/search/CutsPanel";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { ListFilter, Undo2, X } from "lucide-react";

const BUTTON =
  "my-0.5 inline-flex h-(--size-control-sm) shrink-0 items-center transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary";

/** «Deshacer», in the bar, when the screen has no notice stack to say it. */
export function UndoRemoval({
  label,
  surface,
  onUndo,
}: {
  /** What was removed. */
  label: string;
  surface: Surface;
  onUndo: () => void;
}) {
  const copy = useUiCopy();
  return (
    <button
      type="button"
      data-ui="search.undo"
      onClick={onUndo}
      title={fillCopy(copy.search.removed, { label })}
      className={`${BUTTON} gap-1 rounded-control px-1.5 text-micro font-medium motion-safe:animate-chip-in ${bySurface(
        surface,
        "text-primary hover:bg-primary/8",
        "text-chrome-link hover:bg-chrome-link/15",
      )}`}
    >
      <Undo2 className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
      {copy.search.undo}
    </button>
  );
}

/** The × that takes away everything set. */
export function ClearAll({ surface, onClear }: { surface: Surface; onClear: () => void }) {
  const copy = useUiCopy();
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={copy.search.clearAll}
      title={copy.search.clearAll}
      className={`${BUTTON} rounded-control px-1.5 ${bySurface(
        surface,
        "text-muted hover:bg-ink/5 hover:text-ink",
        "text-chrome-muted hover:bg-chrome-ink/10 hover:text-chrome-ink",
      )}`}
    >
      <X className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
    </button>
  );
}

/** The funnel that opens the cuts panel: you see that it filters, and how much. */
export function CutsButton({
  panel,
  count,
  surface,
}: {
  panel: CutsPanelControl;
  /** How many things are set. The ones on TOP are counted and not the leaves:
   *  «three» has to be what is seen in the bar, and what
   *  is seen is a group, not its two conditions. */
  count: number;
  surface: Surface;
}) {
  const copy = useUiCopy();
  return (
    <button
      ref={panel.button}
      type="button"
      /* Opened with Enter or Space (no pointer, `detail` 0): the keys go on inside it. */
      onClick={(event) => panel.toggle(event.detail === 0 ? "keys" : "pointer")}
      aria-expanded={panel.isOpen}
      aria-controls={panel.isOpen ? panel.id : undefined}
      /* Named on purpose, not by its content: once something is set the count is
         the only text inside, and it became the whole name — «1» instead of what
         the button opens. The count stays IN the name because it is what shows. */
      aria-label={
        count === 0
          ? copy.search.tools
          : fillCopy(count === 1 ? copy.search.toolsSetOne : copy.search.toolsSetMany, {
              label: copy.search.tools,
              count: numberFormat(copy.locale).format(count),
            })
      }
      title={copy.search.tools}
      className={`${BUTTON} mr-0.5 gap-1 rounded-control border px-2 text-micro ${
        count > 0 || panel.isOpen
          ? bySurface(
              surface,
              "border-primary/30 bg-primary/8 text-primary",
              "border-chrome-link/35 bg-chrome-link/15 text-chrome-link",
            )
          : bySurface(
              surface,
              "border-transparent text-muted hover:bg-ink/5 hover:text-ink",
              "border-transparent text-chrome-muted hover:bg-chrome-ink/10 hover:text-chrome-ink",
            )
      }`}
    >
      <ListFilter className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
      {/* The word, when the bar has room and nothing is set: an icon alone was the
          reason few found the filters. Once something is set the button is lit and shows
          the count, and the word goes — «Filtrar 2» would not be inside its name. */}
      {count > 0 ? (
        <span className="text-micro tabular-nums">{count}</span>
      ) : (
        <span className="hidden font-medium @md/bar:inline">{copy.search.toolsShort}</span>
      )}
    </button>
  );
}
