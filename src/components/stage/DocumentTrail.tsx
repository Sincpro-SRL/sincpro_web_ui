"use client";

import { documentsShown } from "@sincpro/web-ui/components/stage/stage";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Block } from "@sincpro/web-ui/primitives/block/Block";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button as AriaButton } from "react-aria-components";

/** One document of the trail. */
export type TrailDocument = {
  id: string;
  /** Its number: «S00142», «FAC/2026/0115». */
  name: string;
  detail?: ReactNode;
  state?: { label: string; tone?: Tone };
  /** Opens it. Without it the document is only read. */
  onOpen?: () => void;
};

/** One kind of document: the orders, the invoices, the payments. */
export type TrailStep = {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Several on purpose: one order is invoiced twelve times. Empty = it has not happened. */
  documents: readonly TrailDocument[];
};

export type DocumentTrailProps = {
  steps: readonly TrailStep[];
  /** The document on screen: marked, and never a button to itself. */
  current?: string;
  title?: string;
  /** How many documents of one step are drawn before «y N más». `current` is always one. */
  max?: number;
  /** Shows the rest of a step — the filtered list. Without it the count is only said. */
  onMore?: (step: TrailStep) => void;
};

/**
 * Where a document comes from and what came out of it: quotation → order → invoices → payments.
 *
 * Context: `Record.Smart` counts the neighbours («2 facturas») and each count opens a list. That
 * answers «how many», and following ONE sale from the quotation to the bank is five lists. Here
 * it is one line, each document with its state, so the step where it stopped is seen at once.
 *
 * A step holds N documents and not one, because the common case is not one to one: a monthly
 * service has one order and an invoice per month. An empty step stays drawn: that nothing was
 * collected yet is the answer, not an absence.
 */
export function DocumentTrail({
  steps,
  current,
  title,
  max = 3,
  onMore,
}: DocumentTrailProps) {
  const copy = useUiCopy();
  return (
    <Block title={title ?? copy.stage.trail}>
      {/* Side by side while the steps fit; on a phone, or in a panel, one under the other with
          the arrow pointing to the next. */}
      <div className="@container min-w-0">
        <ol
          data-ui="document-trail"
          className="flex min-w-0 flex-col items-stretch gap-2 @2xl:flex-row @2xl:flex-wrap"
        >
          {steps.map((step, i) => {
            const Icon = step.icon;
            const shown = documentsShown(step.documents, current, max);
            const rest = step.documents.length - shown.length;
            return (
              <li
                key={step.id}
                className="flex min-w-0 flex-col gap-2 @2xl:min-w-(--container-name) @2xl:flex-1 @2xl:flex-row"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-control bg-ground p-2">
                  <span className="flex items-center gap-1.5 text-micro font-medium text-muted">
                    {Icon === undefined ? null : (
                      <Icon className="size-(--size-icon-sm)" aria-hidden />
                    )}
                    {step.label}
                  </span>
                  {step.documents.length === 0 ? (
                    <span className="text-meta text-muted">{copy.stage.notYet}</span>
                  ) : (
                    shown.map((one) => (
                      <TrailCard key={one.id} document={one} here={one.id === current} />
                    ))
                  )}
                  {rest <= 0 ? null : onMore === undefined ? (
                    <span className="text-micro text-muted">
                      {fillCopy(copy.stage.more, { count: rest })}
                    </span>
                  ) : (
                    <AriaButton
                      onPress={() => onMore(step)}
                      className={
                        "rounded-control px-2 py-0.5 text-left text-micro text-info focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                      }
                    >
                      {fillCopy(copy.stage.more, { count: rest })}
                    </AriaButton>
                  )}
                </div>
                {i === steps.length - 1 ? null : (
                  <ArrowRight
                    className="size-(--size-icon-sm) shrink-0 rotate-90 self-center text-muted @2xl:rotate-0"
                    aria-hidden
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </Block>
  );
}

function TrailCard({ document, here }: { document: TrailDocument; here: boolean }) {
  const inside = (
    <>
      <span className="truncate text-meta font-medium text-ink">{document.name}</span>
      {document.detail === undefined ? null : (
        <span className="text-micro text-muted">{document.detail}</span>
      )}
      {document.state === undefined ? null : (
        <span>
          <Tag tone={document.state.tone ?? "neutral"}>{document.state.label}</Tag>
        </span>
      )}
    </>
  );
  const box = `flex min-w-0 flex-col gap-1 rounded-control border bg-surface p-2 text-left ${
    here ? "border-primary" : "border-line"
  }`;
  return here || document.onOpen === undefined ? (
    <div className={box} aria-current={here ? "true" : undefined}>
      {inside}
    </div>
  ) : (
    <AriaButton
      onPress={document.onOpen}
      className={`${box} hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary`}
    >
      {inside}
    </AriaButton>
  );
}
