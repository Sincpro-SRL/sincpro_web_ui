"use client";

import { PAGE_SIZES } from "@sincpro/web-ui/components/listing/pageSizes";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { byDensity, bySurface } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { useViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/* ---------------------------------------------------------------- *
 *  THE FOOTER AND ITS PAGINATION
 * ---------------------------------------------------------------- */

/** How many of how many, and how I move to the next page.
 *
 *  **It lives ONCE and it is mounted in two places.** The normal destination is
 *  the search bar: you search, you narrow down and you paginate on the same
 *  line, without looking down to the footer to discover there are another
 *  hundred and sixty. The footer (`ListingFooter`) existed only for the lists
 *  that do NOT have a search box — there is no narrowing line there to put it on.
 *
 *  Two implementations of one pagination diverge at the first fix, so this is
 *  the only one and both places receive it.
 *
 *  ── The range, not the page number ──────────────────────────────────
 *
 *  «1–25 de 187» answers three questions —where I am, how much I see, how much
 *  there is— and «page 1 of 8» answers a single one, in units that depend on a
 *  page size the user did not choose.
 *
 *  ── Why the page size is visible ────────────────────────────────────
 *
 *  Because it is the difference between scrolling eight times and scrolling
 *  once. In a tool where somebody compares a hundred and eighty invoices,
 *  leaving it fixed at 25 forces paginating over something that is not a
 *  product decision. */
export function Pagination({
  from,
  to,
  total,
  pageSize,
  pageSizes = PAGE_SIZES,
  onPageSizeChange,
  onPrev,
  onNext,
  surface,
  look: ownLook,
}: {
  from: number;
  to: number;
  total: number;
  pageSize?: number;
  pageSizes?: readonly number[];
  onPageSizeChange?: (next: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** By default it inherits it from the surface that wraps it. */
  surface?: Surface;
  /** `plain`: quiet, the range and two arrows. `pill`: the position stands out — the record's
   *  pager's translucent primary pill. Absent, the view style's: `modern` → `pill`. */
  look?: "plain" | "pill";
}) {
  const density = useDensity();
  const copy = useUiCopy();
  const activeSurface = useSurface(surface);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const listId = useId();
  const range = useRef<HTMLButtonElement>(null);
  /* Back to the range once the size is set or dropped: the field goes away under the focus,
     and a focus left on the page's body sends the next Tab to its first control. */
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) range.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  /* The modern style's position is the record's pager's: one translucent primary pill, so a
     list and a record say «where I am in the set» the same way. */
  const style = useViewStyle();
  const pill = (ownLook ?? (style === "modern" ? "pill" : "plain")) === "pill";
  const faint = pill
    ? bySurface(activeSurface, "text-primary", "text-chrome-link")
    : bySurface(activeSurface, "text-muted", "text-chrome-muted");
  const strong = pill
    ? bySurface(activeSurface, "text-primary", "text-chrome-link")
    : bySurface(activeSurface, "text-ink", "text-chrome-ink");

  const arrow = `inline-flex size-(--size-control-sm) items-center justify-center rounded-pill transition-colors duration-(--duration-instant) disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
    pill
      ? bySurface(
          activeSurface,
          "text-primary not-disabled:hover:bg-primary/15",
          "text-chrome-link not-disabled:hover:bg-chrome-link/20",
        )
      : bySurface(
          activeSurface,
          "text-muted not-disabled:hover:bg-ink/6 not-disabled:hover:text-ink",
          "text-chrome-muted not-disabled:hover:bg-chrome-ink/12 not-disabled:hover:text-chrome-ink",
        )
  }`;

  const canEdit =
    pageSize !== undefined && onPageSizeChange !== undefined && density === "comfortable";
  const sizes =
    pageSize !== undefined && !pageSizes.includes(pageSize)
      ? [...pageSizes, pageSize]
      : pageSizes;

  function commitSize(raw: string) {
    /* Enter commits and the field leaves; its blur on the way out must not commit twice. */
    if (!editing) return;
    const next = Number(raw);
    if (!Number.isFinite(next) || next < 1) {
      setEditing(false);
      return;
    }
    onPageSizeChange?.(Math.floor(next));
    setEditing(false);
  }

  return (
    <div
      data-ui="pagination"
      data-look={pill ? "pill" : "plain"}
      className={`flex shrink-0 items-center ${byDensity(density, "gap-1", "gap-0.5")} ${
        pill
          ? `rounded-pill border p-0.5 pl-2.5 ${bySurface(
              activeSurface,
              "border-primary/20 bg-primary/8",
              "border-chrome-link/30 bg-chrome-link/12",
            )}`
          : ""
      }`}
    >
      {/* The range IS the control: you touch it and you choose how many fit.
          Presets (25 / 80 / 100) sit in the datalist; typing 1000 is valid and
          the custom size is kept on the next open. */}
      {editing && canEdit ? (
        <>
          <input
            autoFocus
            type="number"
            min={1}
            step={1}
            list={listId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => commitSize(draft)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitSize(draft);
              }
              if (event.key === "Escape") setEditing(false);
            }}
            aria-label={copy.pager.size}
            /* Inside the pill it is a pill: a square box there broke the one shape the
               position has. */
            className={`h-(--size-control-sm) w-24 border px-1.5 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
              pill
                ? "rounded-pill px-2.5 text-meta font-semibold"
                : "rounded-control text-micro"
            } ${bySurface(
              activeSurface,
              pill
                ? "border-primary/30 bg-surface text-primary"
                : "border-line-strong bg-surface text-ink",
              "border-chrome-ink/45 bg-chrome-ink/8 text-chrome-ink",
            )}`}
          />
          <datalist id={listId}>
            {sizes.map((size) => (
              <option key={size} value={size} />
            ))}
          </datalist>
        </>
      ) : (
        <span
          className={`tabular-nums whitespace-nowrap ${pill ? "text-meta font-semibold" : "text-micro"} ${faint}`}
        >
          {canEdit ? (
            <button
              ref={range}
              type="button"
              onClick={() => {
                setDraft(String(pageSize));
                setEditing(true);
              }}
              title={fillCopy(copy.pager.sizeHint, { size: pageSize ?? 0 })}
              /* Plain, the range says it is touchable with a dotted underline. In the pill an
                 underline read as a typo under a label: there it lights up like the arrows
                 beside it, which are the pill's other buttons. */
              className={`transition-colors duration-(--duration-instant) ${strong} ${
                pill
                  ? `-mx-1.5 -my-1 rounded-pill px-1.5 py-1 ${bySurface(
                      activeSurface,
                      "hover:bg-primary/15",
                      "hover:bg-chrome-link/20",
                    )}`
                  : `rounded-control underline decoration-dotted underline-offset-4 ${bySurface(
                      activeSurface,
                      "decoration-line-strong hover:decoration-primary",
                      "decoration-chrome-ink/40 hover:decoration-chrome-link",
                    )}`
              } focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary`}
            >
              {numberFormat(copy.locale).format(from)}–{numberFormat(copy.locale).format(to)}
            </button>
          ) : (
            <span className={strong}>
              {numberFormat(copy.locale).format(from)}–{numberFormat(copy.locale).format(to)}
            </span>
          )}
          <span className="mx-1">/</span>
          {numberFormat(copy.locale).format(total)}
        </span>
      )}

      {/* They turn off at the ends, they do not disappear: a control that hides
          shifts the others, and whoever was going to press «previous» ends up
          pressing «next». */}
      <span className="flex items-center">
        <button
          type="button"
          onClick={onPrev}
          disabled={from <= 1}
          aria-label={copy.pager.prev}
          title={copy.pager.prev}
          className={arrow}
        >
          <ChevronLeft className="size-(--size-icon-md)" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={to >= total}
          aria-label={copy.pager.next}
          title={copy.pager.next}
          className={arrow}
        >
          <ChevronRight className="size-(--size-icon-md)" strokeWidth={2} />
        </button>
      </span>
    </div>
  );
}

/* `ListingFooter` lived here and was deleted. It existed for the lists without
   a search box, and none were left: the `ListingBar` always has its line, so
   the pagination always finds somewhere to go.

   It gets deleted instead of kept «just in case». A piece with no consumers is
   not maintained, not tested and not looked at — and the day somebody uses it
   they are going to find the version from six months ago. */

/* `ListingEmpty` lived here and was deleted: it was `return <Empty …/>` and
   nothing else, and on top of that it lost the `align` prop. A wrapper that
   adds nothing is one more name to learn and one more piece to maintain.
   Whoever needs a list's empty state uses `Empty`, which is the one with the
   story. */
