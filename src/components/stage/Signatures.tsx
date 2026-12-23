"use client";

import { type Signature, SIGNATURE_TONE } from "@sincpro/web-ui/components/stage/stage";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Block } from "@sincpro/web-ui/primitives/block/Block";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";

export type SignaturesProps = {
  /** In the order they are asked for. */
  items: readonly Signature[];
  title?: string;
};

/**
 * Who has to approve something, in order, and whose turn it is.
 *
 * Context: «pending» does not say who to call. An approval with three signatures waits on ONE
 * person, and that person is what the one who asked needs to see. A refusal keeps its reason
 * here, on the signature that gave it: the next attempt starts from why the last one failed.
 *
 * It reads; it does not sign. The buttons belong to the record (`Record.Actions`) or to the
 * queue (`List.Review`), where the permission to press them is known.
 */
export function Signatures({ items, title }: SignaturesProps) {
  const copy = useUiCopy();
  return (
    <Block title={title ?? copy.stage.signatures} flush>
      <ol data-ui="signatures">
        {items.map((one, i) => (
          <li
            key={one.id}
            data-state={one.state}
            aria-current={one.state === "turn" ? "step" : undefined}
            className="flex min-w-0 flex-col gap-1 border-t border-line px-3 py-2 first:border-t-0"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-micro text-muted tabular-nums">{i + 1}</span>
              <span className="min-w-0 text-meta text-ink">{one.by}</span>
              <span className="ml-auto inline-flex items-center gap-2">
                {one.at === undefined ? null : (
                  <span className="text-micro text-muted">
                    <DateValue when={one.at} format="date" />
                  </span>
                )}
                <Tag tone={SIGNATURE_TONE[one.state]}>{copy.stage.signature[one.state]}</Tag>
              </span>
            </span>
            {one.note === undefined ? null : (
              <span className="max-w-prose text-micro text-muted">{one.note}</span>
            )}
          </li>
        ))}
      </ol>
    </Block>
  );
}
