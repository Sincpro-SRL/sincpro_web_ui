"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import type { LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

/**
 * WHAT THE RECORD IS CALLED, and what is said beside its name.
 *
 * In compact the TITLE is not drawn, for the same reason as in
 * `Listing`: the surface header already says it. Drawing it here showed it
 * twice in the same 480 px drawer — and the name of a customer in this product
 * reaches 50 characters, so the repetition eats two whole lines.
 *
 * What does NOT go away: the `tag`, the state, the counters and the aspects.
 * They are what the drawer header does not say and the only way to see what
 * hangs off it without pinning the panel.
 */
export function HeaderIdentity({
  nameRef,
  kicker,
  icon: Icon,
  title,
  subtitle,
  tag,
  figure,
  aspects,
  counters,
  status,
  metrics,
}: {
  nameRef: Ref<HTMLHeadingElement>;
  kicker?: string;
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  tag?: { label: string; tone?: Tone };
  figure?: { label: string; value: ReactNode };
  aspects?: ReactNode;
  /** The counters, the state and the metrics live in the RAIL. They come here only when the
   *  rail is not there —in a drawer, in a dialog—. */
  counters: ReactNode;
  status: ReactNode;
  metrics: ReactNode;
}) {
  const density = useDensity();
  const isNamed = density === "comfortable";
  return (
    <div
      className={`flex flex-col ${byDensity(density, "gap-2.5 px-4 pt-3.5", "gap-2 px-0 pt-0")}`}
    >
      {/* The counters go FIRST: the first thing to be read has to be what that surface's
          header does NOT say, and the title already said it. */}
      {counters === null ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">{counters}</div>
      )}

      {/* It wraps: when the name and the figure do not fit side by side (a phone),
          the figure goes below. Without wrapping, the figure kept its width and the
          name — the entry point of the screen — was cut to «FAC…». */}
      <div className="flex min-w-0 flex-wrap items-start gap-x-5 gap-y-2">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon === undefined || !isNamed ? null : (
            <span className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-box bg-ink/5 text-muted">
              <Icon className="size-(--size-icon-lg)" strokeWidth={1.75} />
            </span>
          )}
          <div className="flex min-w-0 flex-col">
            {kicker === undefined || !isNamed ? null : (
              <span className="text-micro font-medium text-muted">{kicker}</span>
            )}
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              {!isNamed ? null : (
                /* `display`, not `title`: the record's name is the entry point of the
                   screen. At the title size (19 px over a 13 px body, 1.46:1) nothing on
                   the sheet stood out and the eye had nowhere to start. On a phone it takes
                   the lines it needs, at the title size: cut, «Carlos Eduardo Rocha …» was nobody's
                   name, and whole at the display one a company's took five lines. */
                <h1
                  ref={nameRef}
                  tabIndex={-1}
                  className="min-w-0 text-title font-semibold wrap-anywhere text-ink outline-0 sm:truncate sm:text-display"
                >
                  {title}
                </h1>
              )}
              {tag === undefined ? null : <Tag tone={tag.tone}>{tag.label}</Tag>}
            </div>
            {subtitle === undefined || !isNamed ? null : (
              <p className="mt-0.5 truncate text-lead text-ink">{subtitle}</p>
            )}
          </div>
        </div>
        {figure === undefined || !isNamed ? null : (
          <div className="ml-auto flex shrink-0 flex-col items-end">
            <span className="text-micro font-medium text-muted">{figure.label}</span>
            <span className="text-display font-semibold tabular-nums text-ink">
              {figure.value}
            </span>
          </div>
        )}
      </div>

      {/* The state belongs to the record and it has to keep being visible. */}
      {status === undefined ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">{status}</div>
      )}

      {metrics}

      {aspects === undefined ? null : (
        /* The line is the sheet's mouth. In comfortable it walks to the
             edges; the current tab sits on it and opens into the page below. */
        <div
          className={`border-b border-line-strong ${byDensity(density, "-mx-4 px-4", "")}`}
        >
          {aspects}
        </div>
      )}
    </div>
  );
}
