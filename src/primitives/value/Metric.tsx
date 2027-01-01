"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { ArrowDownRight, ArrowUpRight, ChevronRight, type LucideIcon } from "lucide-react";
import { Children, type ReactNode } from "react";

/**
 * A metric that also FILTERS: «2 por confirmar», «41 por entregar».
 *
 * Context: it is different from `KeyValue` and from a `ListingBar` counter, and
 * the difference is that this one gets pressed. A number that leads somewhere has
 * to look like something that gets pressed, or nobody discovers that the list can
 * be narrowed from there — which is the most common case of «I didn't know you
 * could do that».
 *
 * ── The color shows up when the narrowing is APPLIED ─────────────────
 *
 * At rest the cards are all the same: sheet background and a hair of border. The
 * only tinted thing is the FIGURE, which is what the card is about. Four
 * different color backgrounds on top of a list are not four filters, they are
 * four stains competing with the rows that don't say which one is applied.
 *
 * The tone paints the background only when the metric is active. There the color
 * does mean something —«I'm only seeing this»— and with a single card lit up
 * there is nothing to compete with.
 *
 * The figure goes big on top and the label small underneath, the other way around
 * from a smart button: here what gets compared at a glance across three cards is
 * the NUMBER.
 */
export type MetricProps = {
  /** The figure. Without it — and not `loading` — it reads «—»: not counted, which is not
   *  zero. */
  value?: number | string;
  label: string;
  /** A second reading of the same count, already formatted, under the label: «6 · Bs
   *  1.000,00» is how many AND how much. Muted and small — the figure on top is still the
   *  one compared across the row. */
  detail?: string;
  /** The figure is being read. The label stays and the box keeps its size, so a row of
   *  metrics does not jump when the numbers land one at a time. */
  loading?: boolean;
  tone?: Tone;
  icon?: LucideIcon;
  /** Present = narrows the list. Absent = only informs, and doesn't get pressed. */
  onClick?: () => void;
  /** This narrowing is applied. */
  active?: boolean;
  /**
   * How it moved against a NAMED period: `{ by: 0.18, against: "2025" }` draws «↗ +18 % vs
   * 2025». Whether up is good is the domain's (`better`, up by default): more sales is
   * good news, more overdue invoices is not. The arrow carries the direction and the word
   * the period, so the colour is never the only channel.
   */
  change?: { by: number; against: string; better?: "up" | "down" };
};

const TONE: Record<Tone, { background: string; text: string; edge: string }> = {
  neutral: { background: "bg-ink/6", text: "text-ink", edge: "border-ink/20" },
  info: { background: "bg-info/10", text: "text-info", edge: "border-info/35" },
  good: { background: "bg-good/10", text: "text-good", edge: "border-good/35" },
  warn: { background: "bg-warn/12", text: "text-warn", edge: "border-warn/40" },
  bad: { background: "bg-bad/10", text: "text-bad", edge: "border-bad/35" },
  /* The gold can't be text over the canvas (2,43:1), so here the figure goes in
     ink and the tone is only visible when the card is lit up. */
  accent: { background: "bg-accent/20", text: "text-ink", edge: "border-accent/50" },
};

/** A number that filters: «2 to confirm». Pressed, the set is only those. */
export function Metric({
  value,
  label,
  detail,
  tone = "neutral",
  icon: Icon,
  onClick,
  active = false,
  change,
  loading = false,
}: MetricProps) {
  const copy = useUiCopy();
  const drawnOn = useSurface();
  const look = TONE[tone];
  const percent = numberFormat(copy.locale, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });

  /* At rest the box is the sheet with a hair of border: that is what makes four
     metrics read as one row and not as four notices. Lit up it gets tinted, and
     there the color says which one is applied. */
  const skin = active
    ? `${look.background} ${look.edge}`
    : bySurface(
        drawnOn,
        "bg-ui-card border-ui-card-border",
        "bg-chrome-ink/6 border-chrome-ink/15",
      );

  const box = `flex min-w-(--container-metric) shrink-0 flex-col justify-center gap-0.5 rounded-ui-card border px-3.5 py-2 text-left transition-colors duration-(--duration-instant) ${skin} ${
    onClick === undefined
      ? ""
      : "cursor-pointer hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
  }`;

  const figure =
    value === undefined
      ? "—"
      : typeof value === "number"
        ? numberFormat(copy.locale).format(value)
        : value;

  const content = (
    <>
      <span
        className={`flex items-center gap-1.5 text-title font-semibold tabular-nums ${look.text}`}
      >
        {Icon === undefined ? null : (
          <Icon className="size-(--size-icon-md)" strokeWidth={2} aria-hidden />
        )}
        {loading ? (
          /* A bar one line of the figure tall (`h-lh`), so the box is the size it will
             be. It appears late, like every skeleton: a fast read never shows it. */
          <span
            aria-hidden
            className={`inline-block h-lh w-16 animate-reveal-late rounded-control ${bySurface(
              drawnOn,
              "bg-ink/8",
              "bg-chrome-ink/12",
            )}`}
          />
        ) : (
          figure
        )}
      </span>
      <span className={`text-micro ${bySurface(drawnOn, "text-muted", "text-chrome-muted")}`}>
        {label}
      </span>
      {/* Unsaid while the figure loads, like the change: an amount beside a skeleton reads as the
          figure. Its line is kept: the box grew when it landed, and moved what is under it. */}
      {detail === undefined ? null : (
        <span
          data-ui="metric.detail"
          className={`text-micro tabular-nums ${bySurface(drawnOn, "text-muted", "text-chrome-muted")}`}
        >
          {loading ? "\u00a0" : detail}
        </span>
      )}
      {change === undefined || loading ? null : (
        <MetricChange change={change} format={percent.format} />
      )}
    </>
  );

  if (onClick === undefined) {
    return (
      <div
        data-ui="metric"
        className={box}
        aria-label={
          loading
            ? `${label}: ${copy.failed.loading}`
            : `${figure} ${label}${detail === undefined ? "" : `, ${detail}`}`
        }
        aria-busy={loading ? true : undefined}
      >
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-busy={loading ? true : undefined}
      data-ui="metric"
      className={box}
    >
      {content}
      {loading ? <span className="sr-only">{copy.failed.loading}</span> : null}
    </button>
  );
}

/** How a figure moved against a named period: «↗ +18 % vs 2025». The arrow carries the
 *  direction and the words the period, so the colour is never the only channel. A board's
 *  stat tile says it the same way. */
export function MetricChange({
  change,
  format,
}: {
  change: NonNullable<MetricProps["change"]>;
  format: (value: number) => string;
}) {
  const copy = useUiCopy();
  const drawnOn = useSurface();
  const up = change.by > 0;
  const flat = change.by === 0;
  const good = flat ? null : up === ((change.better ?? "up") === "up");
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  /* On the chrome the states have their own steps; on the canvas, the usual ones. */
  const color =
    good === null
      ? bySurface(drawnOn, "text-muted", "text-chrome-muted")
      : good
        ? bySurface(drawnOn, "text-good", "text-chrome-good")
        : bySurface(drawnOn, "text-bad", "text-chrome-bad");
  return (
    <span className={`flex items-center gap-1 text-micro tabular-nums ${color}`}>
      {flat ? null : <Arrow className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />}
      {format(change.by)}
      <span className={bySurface(drawnOn, "text-muted", "text-chrome-muted")}>
        {fillCopy(copy.chart.against, { name: change.against })}
      </span>
    </span>
  );
}

export type MetricsProps = {
  children: ReactNode;
  /** What the figures count, together: «Etapa». It names the group for a screen reader. */
  label?: string;
  /**
   * The figures are the steps of ONE way, in order — «Pedido 2 › Factura 4 › Packing list 2» —:
   * a chevron before each says where it comes from, and on a phone they line up in three
   * columns. Where a row breaks no chevron is left hanging.
   */
  ordered?: boolean;
};

/** The row of metrics. It wraps if they don't fit; it doesn't scroll: a hidden
 *  metric is a filter nobody finds. With none — each may draw nothing for whoever may not see it — it
 *  takes no room. */
export function Metrics({ children, label, ordered = false }: MetricsProps) {
  const group = label === undefined ? {} : { role: "group", "aria-label": label };
  if (!ordered)
    return (
      /* On a phone, two columns: each box as wide as its own words made a ragged wall. The one
         left alone takes the row. */
      <div
        {...group}
        className="flex min-w-0 flex-wrap items-stretch gap-2 empty:hidden max-sm:grid max-sm:grid-cols-2 max-sm:*:min-w-0 max-sm:*:last:odd:col-span-2"
      >
        {children}
      </div>
    );
  return (
    <div
      {...group}
      data-ui="metrics"
      data-ordered=""
      className="metric-way flex min-w-0 flex-wrap items-stretch gap-x-6 gap-y-2 max-sm:grid max-sm:w-full max-sm:grid-cols-3 max-sm:gap-x-4"
    >
      {Children.toArray(children).map((child, index) => (
        /* The mark lives in the gap BEFORE its figure: at the start of a row it falls outside
           the box, which clips it. */
        <div key={index} className="relative grid min-w-0">
          {index === 0 ? null : (
            <ChevronRight
              aria-hidden
              strokeWidth={2}
              className="absolute top-1/2 right-full mr-1.5 size-(--size-icon-sm) -translate-y-1/2 text-muted max-sm:mr-0.5"
            />
          )}
          {child}
        </div>
      ))}
    </div>
  );
}
