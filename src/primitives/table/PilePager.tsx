"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { PilePage } from "@sincpro/web-ui/foundations/grouping";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ARROW =
  "inline-flex size-(--size-control-sm) items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) disabled:opacity-30 not-disabled:hover:bg-ink/6 not-disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * The pager on an open pile's header — «51–100 / 2.328 ‹ ›» —, as Odoo draws it on a group's
 * line: where the rows shown fall among the pile's, and the page before and after.
 *
 * Context: it reads as the list's pager (`Pagination`, plain) — the range, then two arrows
 * with the same words —, drawn here because a primitive knows no component. It sits on a
 * header that folds the pile on a press: its own presses stop there, so turning a page never
 * folds what is being read.
 */
export function PilePager({ page }: { page: PilePage }) {
  const copy = useUiCopy();
  const write = (value: number) => numberFormat(copy.locale).format(value);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only keeps its presses to itself
    <span
      data-ui="pile.pager"
      className="inline-flex shrink-0 items-center gap-1 text-micro font-normal tabular-nums text-muted"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <span className="px-1 text-ink">
        {write(page.from)}–{write(page.to)}
      </span>
      <span>/ {write(page.count)}</span>
      <button
        type="button"
        className={ARROW}
        aria-label={copy.pager.prev}
        disabled={page.prev === undefined}
        onClick={page.prev}
      >
        <ChevronLeft className="size-(--size-icon-sm)" aria-hidden />
      </button>
      <button
        type="button"
        className={ARROW}
        aria-label={copy.pager.next}
        disabled={page.next === undefined}
        onClick={page.next}
      >
        <ChevronRight className="size-(--size-icon-sm)" aria-hidden />
      </button>
    </span>
  );
}
