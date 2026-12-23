"use client";

import { type Requirement, requirementsLeft } from "@sincpro/web-ui/components/stage/stage";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Block } from "@sincpro/web-ui/primitives/block/Block";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { CircleCheck, CircleDashed } from "lucide-react";

export type RequirementsProps = {
  /** The stage they lead to: «Cobrado». It is named in the heading. */
  stage: string;
  items: readonly Requirement[];
};

/**
 * What a record still needs to reach its next stage, beside the `StatusBar` that says where
 * it is.
 *
 * Context: a stage bar answers «where», and the question a person has is «why is it still
 * here?». Without this the answer arrives as a refusal, after pressing the button. The list
 * says it before: what is done, what is missing, and next to each missing one the way to
 * answer it.
 *
 * It does not decide anything. Which requirements a stage has is the backend's rule; this
 * draws the answer, so a screen never becomes the place where the process is written.
 */
export function Requirements({ stage, items }: RequirementsProps) {
  const copy = useUiCopy();
  const { left, total } = requirementsLeft(items);
  return (
    <Block
      title={fillCopy(copy.stage.toReach, { stage })}
      status={
        left === 0
          ? { label: copy.stage.ready, tone: "good" }
          : {
              label: fillCopy(left === 1 ? copy.stage.leftOne : copy.stage.left, {
                left,
                total,
              }),
              tone: "warn",
            }
      }
      flush
    >
      <ul data-ui="requirements">
        {items.map((one) => {
          const Icon = one.done ? CircleCheck : CircleDashed;
          return (
            <li
              key={one.id}
              data-done={one.done}
              className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3 py-2 first:border-t-0"
            >
              <Icon
                className={`size-(--size-icon-md) shrink-0 ${one.done ? "text-good" : "text-warn"}`}
                aria-hidden
              />
              <span className="sr-only">
                {one.done ? copy.stage.done : copy.stage.pending}
              </span>
              <span className="min-w-0 text-meta text-ink">{one.label}</span>
              {one.detail === undefined ? null : (
                <span className="min-w-0 text-micro text-muted">{one.detail}</span>
              )}
              {one.optional === true ? <Tag>{copy.stage.optional}</Tag> : null}
              {one.done || one.action === undefined ? null : (
                <span className="ml-auto">{one.action}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Block>
  );
}
