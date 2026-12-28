"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { PileFoot } from "@sincpro/web-ui/foundations/grouping";

/**
 * The foot of a short pile, as words: «Show 50 more of 49,950», or «Showing 500 of 49,950»
 * when there is no next page — and of a short LEVEL of piles: «Show 50 more groups of 760».
 *
 * Context: the table's row and the list's line both draw it, each in its own frame (a `td`
 * with a `colSpan`, an indented line), so this is only what goes inside. The end is quiet
 * text and not a disabled button: there is nothing to press, and a control that does
 * nothing is the bug this replaced.
 */
export function PileFootLine({
  foot,
  onMore,
  of = "rows",
}: {
  foot: PileFoot;
  onMore: () => void;
  /** What the foot pages: a pile's rows (`pileFoot`) or a level's piles (`pilesFoot`). */
  of?: "rows" | "piles";
}) {
  const copy = useUiCopy();
  const write = (value: number) => numberFormat(copy.locale).format(value);
  const words =
    of === "piles"
      ? {
          more:
            foot.kind === "more" && foot.left === 1
              ? (copy.table.pilesMoreOne ?? copy.table.pilesMore)
              : copy.table.pilesMore,
          moreOf: copy.table.pilesMoreOf,
          shown: copy.table.pilesShown,
        }
      : {
          more: copy.table.pileMore,
          moreOf: copy.table.pileMoreOf,
          shown: copy.table.pileShown,
        };
  if (foot.kind === "end") {
    return (
      <span className="text-meta text-muted">
        {fillCopy(words.shown, { shown: write(foot.shown), count: write(foot.count) })}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onMore}
      className="rounded-control text-meta text-primary transition-colors duration-(--duration-instant) hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
    >
      {foot.next === undefined
        ? fillCopy(words.more, { count: write(foot.left) })
        : fillCopy(words.moreOf, { count: write(foot.next), left: write(foot.left) })}
    </button>
  );
}
