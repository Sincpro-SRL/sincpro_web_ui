"use client";

import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  SETUP CARD — turning something on, with the result in sight.
 *
 *      ┌ Paso 1 de 2 · Conectar Slack ───────────────────────────────┐
 *      │ ┌─────────────────────────┐ ┌─────────────────────────────┐ │
 *      │ │ Trabaja desde un hilo   │ │  # cobranzas                 │ │
 *      │ │ de Slack.               │ │  (the preview: what it will │ │
 *      │ │ Why, in two paragraphs. │ │   look like once it is on)  │ │
 *      │ │                         │ │                             │ │
 *      │ │ [ Conectar Slack ]      │ ├─────────────────────────────┤ │
 *      │ └─────────────────────────┘ │ caption: what you are seeing│ │
 *      └─────────────────────────────┴─────────────────────────────┘ ┘
 *
 *  Context: connecting an integration, turning on a module, enabling the electronic invoice —
 *  the first time, the person does not know what they are agreeing to. A form of settings
 *  answers HOW; this answers WHY and WHAT CHANGES, which is what decides the press: on the
 *  left the reason and the one action, on the right the screen as it will be (a chat, a
 *  sample invoice, a list filled with what the integration brings). It is not a `StepFlow`:
 *  there is nothing to fill here, only something to start — the steps after the press (the
 *  provider's consent, a choice of channel) are the application's, and `step` only says where
 *  in that path this card stands.
 *
 *  Narrow, the preview goes under the reason: the action stays where the reading ends.
 * ==================================================================== */

export type SetupCardProps = {
  /** Where this card stands in the path: «Paso 1 de 2 · Conectar Slack». */
  step?: { index: number; total: number; label?: string };
  /** What it does for the person, as a sentence: «Trabaja desde un hilo de Slack.» */
  title: string;
  /** The reason, in a paragraph or two (`<p>`). */
  children?: ReactNode;
  /** The ONE thing to do: a primary `Button`, at the foot of the reason. */
  action: ReactNode;
  /** What it will look like once it is on: any composition of the system. */
  preview: ReactNode;
  /** Under the preview, what the person is looking at: «El asistente lee la alerta y
   *  propone el arreglo dentro de Slack.» */
  caption?: string;
};

export function SetupCard({
  step,
  title,
  children,
  action,
  preview,
  caption,
}: SetupCardProps) {
  const copy = useUiCopy();
  const where =
    step === undefined
      ? undefined
      : [
          fillCopy(copy.stepFlow.position, {
            index: String(step.index),
            total: String(step.total),
          }),
          step.label,
        ]
          .filter((one) => one !== undefined)
          .join(" · ");
  return (
    /* It is the page's content, so it brings the page's margin. */
    <div className="p-4 sm:p-6">
      <section
        data-ui="setup"
        aria-label={title}
        className="@container mx-auto flex max-w-(--container-sheet) min-w-0 flex-col gap-2 rounded-ui-card border border-ui-card-border bg-ground p-2"
      >
        {where === undefined ? null : (
          <p data-ui="setup.step" className="px-3 pt-1 text-micro text-muted">
            {where}
          </p>
        )}
        <div className="flex min-w-0 flex-col gap-2 @3xl:flex-row">
          <div
            data-ui="setup.reason"
            className="flex min-w-0 flex-col gap-6 rounded-ui-card border border-ui-card-border bg-surface p-8 @3xl:flex-3"
          >
            <div className="flex min-w-0 flex-col gap-4">
              <h2 className="text-display font-semibold text-balance text-ink">{title}</h2>
              {children === undefined ? null : (
                <div className="flex max-w-prose flex-col gap-3 text-body text-muted">
                  {children}
                </div>
              )}
            </div>
            <div className="mt-auto flex min-w-0 flex-col *:w-full">{action}</div>
          </div>
          <figure
            data-ui="setup.preview"
            className="flex min-w-0 flex-col overflow-clip rounded-ui-card border border-ui-card-border bg-surface @3xl:flex-4"
          >
            <div className="min-h-0 flex-1">{preview}</div>
            {caption === undefined ? null : (
              <figcaption className="border-t border-line px-4 py-3 text-micro text-muted">
                {caption}
              </figcaption>
            )}
          </figure>
        </div>
      </section>
    </div>
  );
}
