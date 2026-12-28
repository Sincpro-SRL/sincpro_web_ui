"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { X } from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE PARTS OF THE LIST'S BAR — one component per question it answers.
 *
 *  `ListingBar` decides which of its three shapes is drawn (inside a record, traditional,
 *  modern) and each shape places these. They read the surface from the bar's band, so none
 *  is told twice whether it stands on the navy.
 * ==================================================================== */

/**
 * One count of what the list is made of — «64 cotizaciones». With `onClick` it also NARROWS
 * the list to them (a quick filter that already says how many it will leave), and `active`
 * says it is applied: a number that leads somewhere is pressed, as a `Metric` is.
 */
export type ListCounter = {
  label: string;
  value: number | string;
  onClick?: () => void;
  active?: boolean;
  /** What the count means — overdue in `bad`. The figure takes it; the label stays muted. */
  tone?: Tone;
};

/** What the bar says while rows are chosen, in the search's place. */
export type ListingBarSelection = {
  count: number;
  onClear?: () => void;
  /** What is done to the chosen rows. */
  actions?: ReactNode;
  /** More match than are chosen: offer to choose them all. */
  matching?: { total: number; onSelect: () => void };
};

/* A count's figure in its tone — text on the canvas, so the readable ones. */
const COUNTER_TONE: Record<Exclude<Tone, "neutral">, string> = {
  info: "text-info",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
  accent: "text-ink",
};

const useOnChrome = () => useSurface() === "chrome";

/** «3 elegidas ×», the offer to choose all that match, and what is done to them. */
export function BarSelection({ count, onClear, actions, matching }: ListingBarSelection) {
  const copy = useUiCopy();
  const onChrome = useOnChrome();
  return (
    <div className="flex min-w-0 items-center gap-x-2">
      {/* The count follows the bar's surface: the canvas tint on the dark chrome was ink on
          navy — the one thing the person just did, unreadable. */}
      <span
        className={`inline-flex h-(--size-control-md) shrink-0 items-center gap-1.5 rounded-control pr-1 pl-2.5 text-meta font-medium ${
          onChrome ? "bg-chrome-ink/14 text-chrome-ink" : "bg-ink/8 text-ink"
        }`}
      >
        <span className="tabular-nums">{numberFormat(copy.locale).format(count)}</span>
        {count === 1 ? copy.selection.chosenOne : copy.selection.chosen}
        <button
          type="button"
          onClick={onClear}
          aria-label={copy.selection.clear}
          title={copy.selection.clear}
          className={`hit-target inline-flex size-5 items-center justify-center rounded-pill transition-colors duration-(--duration-instant) ${
            onChrome ? "hover:bg-chrome-ink/20" : "hover:bg-primary/20"
          }`}
        >
          <X className="size-3" strokeWidth={2.5} />
        </button>
      </span>
      {/* Ticking the header box chose THIS page; the bulk action may be meant for all that
          match. Said with the number, Gmail's way, and only while it is not already so. */}
      {matching === undefined || matching.total <= count ? null : (
        <button
          type="button"
          onClick={matching.onSelect}
          className={`shrink-0 rounded-control px-1 text-meta font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
            onChrome ? "text-chrome-link" : "text-primary"
          }`}
        >
          {fillCopy(copy.selection.allMatching, {
            count: numberFormat(copy.locale).format(matching.total),
          })}
        </button>
      )}
      {/* The bulk actions do NOT exist outside the selection: they appear here, in the
          centre, and they go away when it gets deselected. */}
      {actions === undefined ? null : (
        <div className="flex min-w-0 items-center gap-1.5">{actions}</div>
      )}
    </div>
  );
}

/** How many records there are, for a line with no page range to say it. A live region: typing
 *  in the search changes it, and somebody who cannot see the rows thin out hears it. */
export function BarCount({ count }: { count: number }) {
  const copy = useUiCopy();
  return (
    <span role="status" className="shrink-0 text-meta text-muted tabular-nums">
      {count === 1
        ? copy.list.countOne
        : fillCopy(copy.list.count, { count: numberFormat(copy.locale).format(count) })}
    </span>
  );
}

/** The list's name. No `truncate`: it may wrap onto two lines — a list that cannot be named in
 *  full is indistinguishable from the one next to it. `title` and semibold: it is the entry
 *  point of the screen; at `lead` it was smaller than the metrics under it, so the largest
 *  thing on a list page was a number (measured 1.46:1 over the body, below the ~1.5 an eye
 *  needs to find where to start). */
export function BarHeading({ title }: { title: string }) {
  const onChrome = useOnChrome();
  return (
    <h2
      className={`text-title leading-tight font-semibold ${onChrome ? "text-chrome-ink" : "text-ink"}`}
    >
      {title}
    </h2>
  );
}

/** The figure's colour: applied, what it means, or the surface's ink. */
function figureTone(counter: ListCounter, onChrome: boolean): string {
  if (counter.active === true) return onChrome ? "text-chrome-link" : "text-primary";
  if (onChrome) return "text-chrome-ink";
  if (counter.tone === undefined || counter.tone === "neutral") return "text-ink";
  return COUNTER_TONE[counter.tone];
}

function BarCounter({ counter }: { counter: ListCounter }) {
  const copy = useUiCopy();
  const onChrome = useOnChrome();
  const { label, value, onClick, active } = counter;
  const words = (
    <>
      <span className={`text-meta font-medium tabular-nums ${figureTone(counter, onChrome)}`}>
        {typeof value === "number" ? numberFormat(copy.locale).format(value) : value}
      </span>
      <span className={`text-micro ${onChrome ? "text-chrome-muted" : "text-muted"}`}>
        {label}
      </span>
    </>
  );
  if (onClick === undefined)
    return <span className="flex items-baseline gap-1">{words}</span>;
  /* Pressed like a link and not like a button: it sits in a sentence about the list. Applied,
     it says so in the primary and with `aria-pressed`. */
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active === true}
      className={`hit-target flex items-baseline gap-1 rounded-control underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        active === true ? "underline" : ""
      }`}
    >
      {words}
    </button>
  );
}

/** What the list is made of: its counters and its sentence. */
export function BarAbout({
  description,
  counters,
}: {
  description: string | undefined;
  counters: readonly ListCounter[] | undefined;
}) {
  const onChrome = useOnChrome();
  if (description === undefined && counters === undefined) return null;
  return (
    <div className="mt-0.5">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        {counters?.map((counter) => (
          <BarCounter key={counter.label} counter={counter} />
        ))}
        {description === undefined ? null : (
          <span
            className={`min-w-0 text-micro ${onChrome ? "text-chrome-muted" : "text-muted"}`}
          >
            {description}
          </span>
        )}
      </div>
    </div>
  );
}

/** What starts something new. */
export function BarActions({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  if (children === undefined) return null;
  return (
    <div className={`flex shrink-0 items-center gap-1.5 ${className}`.trimEnd()}>
      {children}
    </div>
  );
}

/** How the set is looked at: the columns, the order, the faces. Always at the end. */
export function BarViews({ children }: { children: ReactNode }) {
  if (children === undefined) return null;
  return <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>;
}

/** The search, or the selection in its place, in a line of three zones.
 *
 *  `overflow-x-clip` and NOT `overflow-hidden`: what has to be clipped is the width —so the
 *  field does not paint over «1–80»—, and `hidden` on one axis forces `auto` on the other, so
 *  it also clipped DOWNWARD. The `SearchBar`'s filter panel hangs with `absolute top-full`,
 *  that is just outside this box: pressing the funnel opened a panel nobody saw. `clip` is the
 *  only value that leaves the other axis `visible`. */
export function BarCenter({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full min-w-0 items-center overflow-x-clip overflow-y-visible">
      {children}
    </div>
  );
}

/** The gap of the bar's lines, by density. */
export function useLineGap(): string {
  return byDensity(useDensity(), "gap-x-4 gap-y-2", "gap-x-2 gap-y-1.5");
}
