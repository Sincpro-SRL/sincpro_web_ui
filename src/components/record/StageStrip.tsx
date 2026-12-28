"use client";

import { NAMED_STAGES, type Stage } from "@sincpro/web-ui/components/record/stage";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Check, CircleAlert } from "lucide-react";

/**
 * Where a record is, across the whole width of a phone: a segment per stage, filled up to the
 * current one, each with its name under it. Past four the names do not fit: the current one goes
 * over the bar with how far it is, «Factura 2/6», and the rest are said to a screen reader.
 *
 * Context: `StatusBar` draws it by itself on a phone. It takes the same `stages`, `current` and
 * `failed`, so a card, a panel or a page of the application's own writes it where it wants it. It
 * was a mark per stage and one name, and read as «1 2 Pagada»: two numbers nobody could place.
 */
export function StageStrip({
  stages,
  current,
  failed = false,
  surface: surfaceProp,
}: {
  stages: readonly Stage[];
  current: string;
  failed?: boolean;
  surface?: Surface;
}) {
  const copy = useUiCopy();
  const chrome = useSurface(surfaceProp) === "chrome";
  const at = stages.findIndex((stage) => stage.id === current);
  const named = stages.length <= NAMED_STAGES;
  const reached = chrome ? "bg-chrome-link" : "bg-primary";
  const fell = chrome ? "bg-chrome-bad" : "bg-danger";
  const ahead = chrome ? "bg-chrome-ink/15" : "bg-ink/10";
  const ink = chrome ? "text-chrome-ink" : "text-ink";
  const muted = chrome ? "text-chrome-muted" : "text-muted";
  return (
    <ol
      aria-label={copy.record.status}
      data-look="strip"
      className="grid w-full min-w-0 gap-x-1.5 gap-y-1"
      style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
    >
      {stages.map((stage, index) => {
        const here = index === at;
        const Icon = here && failed ? CircleAlert : index < at ? Check : null;
        const name = (
          <>
            {Icon === null ? null : (
              <Icon
                aria-hidden
                strokeWidth={2.5}
                className={`mt-0.5 size-(--size-icon-sm) shrink-0 ${here && failed ? (chrome ? "text-chrome-bad" : "text-danger") : ""}`}
              />
            )}
            <span className="min-w-0 wrap-break-word hyphens-auto">{stage.label}</span>
          </>
        );
        return (
          <li
            key={stage.id}
            aria-current={here ? "step" : undefined}
            data-failed={here && failed ? true : undefined}
            className="contents"
          >
            <span
              aria-hidden
              style={{ gridRow: named ? 1 : 2, gridColumn: index + 1 }}
              className={`h-1.5 rounded-pill ${here && failed ? fell : index <= at ? reached : ahead}`}
            />
            {named ? (
              <span
                style={{ gridRow: 2, gridColumn: index + 1 }}
                className={`flex min-w-0 items-start gap-1 text-micro ${here ? `font-semibold ${ink}` : muted}`}
              >
                {name}
              </span>
            ) : here ? (
              <span
                style={{ gridRow: 1, gridColumn: "1 / -1" }}
                className={`flex min-w-0 items-baseline justify-between gap-3 text-meta font-semibold ${ink}`}
              >
                <span className="flex min-w-0 items-start gap-1">{name}</span>
                <span className={`shrink-0 font-normal tabular-nums ${muted}`}>
                  {`${numberFormat(copy.locale).format(at + 1)}/${numberFormat(copy.locale).format(stages.length)}`}
                </span>
              </span>
            ) : (
              <span className="sr-only">{stage.label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
