"use client";

import type { DockMoment } from "@sincpro/web-ui/components/record/dock";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { DOT_TONE } from "@sincpro/web-ui/primitives/tag/Tag";

/* The mark in each tone when it is an icon; the dot is `Tag`'s own (`DOT_TONE`). */
const INK: Record<Tone, { canvas: string; chrome: string }> = {
  neutral: { canvas: "text-muted", chrome: "text-chrome-muted" },
  info: { canvas: "text-info", chrome: "text-chrome-link" },
  good: { canvas: "text-good", chrome: "text-chrome-good" },
  warn: { canvas: "text-warn", chrome: "text-chrome-warn" },
  bad: { canvas: "text-bad", chrome: "text-chrome-bad" },
  accent: { canvas: "text-accent", chrome: "text-chrome-accent" },
};

/**
 * The pill's sentence: a dot of its tone (or its icon), the text, and the help under it.
 *
 * Context: one look for every screen — the unsaved changes, a record waiting on someone,
 * «Guardado» — so the message is told apart by its words and its tone, never by who wrote
 * the screen. It draws, it does not announce: the host keeps ONE always-mounted live region
 * (the pill, `DirtyBar`) — a region inserted together with its words is not reliably read.
 * The visible part is keyed by its text: a new sentence enters with a short rise, so dirty → saved → the record's state reads as one place
 * changing, not as a pill rebuilt. The global reduced-motion rule flattens it.
 *
 * It gives way first: one row on a phone too, the sentence truncates and the buttons stay.
 */
export function DockMessage({
  moment,
  detailId,
}: {
  moment: DockMoment | undefined;
  /** The help's id, for the button it explains (Save names why it is off). */
  detailId?: string;
}) {
  const surface = useSurface() === "chrome" ? "chrome" : "canvas";
  const tone = moment?.tone ?? "neutral";
  const Icon = moment?.icon;
  return (
    <>
      {moment === undefined ? null : (
        <span
          key={moment.text}
          data-ui="dock.message"
          data-tone={tone}
          className="flex min-w-0 shrink! items-center gap-2 px-2.5 transition-[opacity,translate] duration-(--duration-quick) ease-(--ease-out) starting:translate-y-0.5 starting:opacity-0"
        >
          {Icon === undefined ? (
            <span aria-hidden className="relative flex size-1.5 shrink-0">
              {moment.busy === true ? (
                <span
                  className={`absolute inline-flex size-full animate-ping rounded-pill opacity-70 ${DOT_TONE[tone][surface]}`}
                />
              ) : null}
              <span
                className={`relative inline-flex size-1.5 rounded-pill ${DOT_TONE[tone][surface]}`}
              />
            </span>
          ) : (
            <Icon
              aria-hidden
              strokeWidth={2.25}
              className={`size-(--size-icon-sm) shrink-0 ${INK[tone][surface]}`}
            />
          )}
          <span className="flex min-w-0 flex-col leading-tight">
            <span
              className={`truncate text-meta font-medium ${surface === "chrome" ? "text-chrome-ink" : "text-ink"}`}
            >
              {moment.text}
            </span>
            {moment.detail === undefined ? null : (
              <span
                {...(detailId === undefined ? {} : { id: detailId })}
                className={`truncate text-micro ${surface === "chrome" ? "text-chrome-muted" : "text-muted"}`}
              >
                {moment.detail}
              </span>
            )}
          </span>
        </span>
      )}
    </>
  );
}
