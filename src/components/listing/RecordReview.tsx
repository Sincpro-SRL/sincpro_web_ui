"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import {
  nextReviewIndex,
  reviewStackOf,
  reviewTallyOf,
} from "@sincpro/web-ui/components/listing/review";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { ProgressBar } from "@sincpro/web-ui/primitives/value/ProgressBar";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

export type ReviewField = { label: string; value: ReactNode };

export type ReviewAction<T> = {
  id: string;
  label: string;
  shortcut?: string;
  primary?: boolean;
  /** The application owns the command state. Both flags also block its shortcut. */
  busy?: boolean;
  disabled?: boolean;
  onSelect: (item: T) => void;
};

export type RecordReviewProps<T> = {
  set: ListSet<T>;
  titleOf: (item: T) => string;
  /** The application says a record is already done: it leaves the stack. */
  done?: (item: T) => boolean;
  fields?: (item: T) => readonly ReviewField[];
  /** The record body, replacing `fields`. A framework draws the entity here. */
  render?: (item: T) => ReactNode;
  /** The scan, the PDF, whatever sits beside the record. */
  aside?: (item: T) => ReactNode;
  actions?: (item: T) => readonly ReviewAction<T>[];
  /** A record was skipped. The stack itself stays here; the application may record it. */
  onSkip?: (item: T) => void;
  /** Controlled place in the stack, or the one it starts on. */
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (next: number) => void;
};

/**
 * Walk a list one record at a time, with the scan beside it. Skip and act with keys.
 *
 * Context: the pile is N records of the current search. Each step draws one record with
 * the parts of a record, and the document beside it. The actions and their keys belong to
 * the application; this face advances, skips and counts. Used alone, the same `ListSet`
 * keeps press, peek, open and selection.
 *
 * J skips, K goes back, Z takes the last skip back. A business key is declared on the
 * action. When the stack is empty, the tally is shown and the application returns to the
 * list by updating `items`.
 */
export function RecordReview<T>({
  set,
  titleOf,
  done,
  fields,
  render,
  aside,
  actions,
  onSkip,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
}: RecordReviewProps<T>) {
  const copy = useUiCopy();
  const stack = useMemo(() => reviewStackOf(set.items, done), [set.items, done]);
  // Keep the same record across a refresh. If it leaves, take its successor
  // at the same position. A controlled index always names a position.
  const placeAt = (index: number) => {
    const item = stack[index];
    return { index, key: item === undefined ? undefined : set.keyOf(item) };
  };
  const [place, setPlace] = useState(() => placeAt(defaultIndex));
  const found =
    indexProp === undefined && place.key !== undefined
      ? stack.findIndex((item) => set.keyOf(item) === place.key)
      : -1;
  const at = indexProp ?? (found < 0 ? place.index : found);
  const setAt = (next: number) => {
    if (indexProp === undefined) setPlace(placeAt(next));
    onIndexChange?.(next);
  };
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set());
  const [lastSkip, setLastSkip] = useState<string | null>(null);

  const safeAt = stack.length === 0 ? 0 : Math.max(0, Math.min(at, stack.length - 1));
  const current = stack[safeAt];
  if (indexProp === undefined && current !== undefined) {
    const key = set.keyOf(current);
    if (key !== place.key || safeAt !== place.index) setPlace({ index: safeAt, key });
  }
  const itemActions = current === undefined ? [] : (actions?.(current) ?? []);

  const skip = () => {
    if (current === undefined) return;
    const id = set.keyOf(current);
    setSkipped((prev) => new Set(prev).add(id));
    setLastSkip(id);
    setAt(nextReviewIndex(stack, set.keyOf, safeAt, new Set(skipped).add(id), 1));
    onSkip?.(current);
  };

  const back = () => {
    if (stack.length === 0) return;
    setAt(nextReviewIndex(stack, set.keyOf, safeAt, skipped, -1));
  };

  const undoSkip = () => {
    if (lastSkip === null) return;
    setSkipped((prev) => {
      const next = new Set(prev);
      next.delete(lastSkip);
      return next;
    });
    const found = stack.findIndex((item) => set.keyOf(item) === lastSkip);
    if (found >= 0) setAt(found);
    setLastSkip(null);
  };

  useShortcuts([
    { keys: "J", run: skip, enabled: current !== undefined },
    { keys: "K", run: back, enabled: stack.length > 0 },
    { keys: "Z", run: undoSkip, enabled: lastSkip !== null },
    ...itemActions
      .filter(
        (action): action is ReviewAction<T> & { shortcut: string } =>
          action.shortcut !== undefined,
      )
      .map((action) => ({
        keys: action.shortcut,
        enabled: !action.disabled && !action.busy,
        run: () => {
          if (current !== undefined) action.onSelect(current);
        },
      })),
  ]);

  if (set.items.length === 0) {
    return <Empty sentence={copy.review.empty} />;
  }

  if (stack.length === 0) {
    const tally = reviewTallyOf(set.items, set.keyOf, done, skipped, stack);
    return (
      <Empty title={copy.review.finished} sentence={fillCopy(copy.review.tally, tally)} />
    );
  }

  const tally = reviewTallyOf(set.items, set.keyOf, done, skipped, stack);

  return (
    <div
      data-ui="record-review"
      className="@container min-w-0 rounded-ui-review border border-ui-review-border bg-ui-review"
    >
      <div className="flex min-w-0 flex-col gap-3 p-3 @3xl:flex-row">
        <section
          data-ui="record-review.record"
          className="flex min-w-0 flex-1 flex-col gap-3"
        >
          <p
            data-ui="record-review.progress"
            aria-live="polite"
            className="text-meta tabular-nums text-muted"
          >
            {fillCopy(
              tally.skipped === 0
                ? copy.review.progress
                : tally.skipped === 1
                  ? copy.review.progressSkippedOne
                  : copy.review.progressSkipped,
              {
                at: safeAt + 1,
                total: stack.length,
                remaining: tally.remaining,
                skipped: tally.skipped,
              },
            )}
          </p>
          <ProgressBar
            label={copy.present.review}
            value={done === undefined ? safeAt + 1 : tally.done}
            maxValue={set.items.length}
            showValue={false}
            width="w-full"
            tone="info"
          />
          <div className="flex items-center gap-2">
            <h2 className="text-title font-semibold text-ink">
              {set.press === undefined ? (
                titleOf(current!)
              ) : (
                <button
                  type="button"
                  className="hit-target text-left text-ink underline-offset-2 hover:underline"
                  onClick={() => set.press?.(current!)}
                >
                  {titleOf(current!)}
                </button>
              )}
            </h2>
            {set.selection === undefined ? null : (
              <SelectBox
                checked={set.selection.has(set.keyOf(current!))}
                onChange={() => set.selection?.toggle(set.keyOf(current!))}
                label={fillCopy(copy.selection.named, { name: titleOf(current!) })}
              />
            )}
          </div>
          {render === undefined ? (
            <dl className="grid gap-4 @lg:grid-cols-2">
              {(fields?.(current!) ?? []).map((field) => (
                <div key={field.label} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-micro font-medium text-muted">{field.label}</dt>
                  <dd className="text-body text-ink">{field.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            render(current!)
          )}
          <div
            data-ui="record-review.actions"
            className="mt-1 flex flex-wrap items-center gap-2 border-t border-line pt-3"
          >
            <Button role="secondary" onClick={back}>
              {copy.review.back} <Kbd keys="K" />
            </Button>
            <Button role="secondary" onClick={skip}>
              {copy.review.skip} <Kbd keys="J" />
            </Button>
            {lastSkip !== null && stack.some((item) => set.keyOf(item) === lastSkip) && (
              <Button role="ghost" onClick={undoSkip}>
                {copy.review.undoSkip} <Kbd keys="Z" />
              </Button>
            )}
            {itemActions.map((action) => (
              <Button
                key={action.id}
                busy={action.busy}
                disabled={action.disabled}
                role={action.primary === true ? "primary" : "secondary"}
                onClick={() => action.onSelect(current!)}
              >
                {action.label}
                {action.shortcut === undefined ? null : <Kbd keys={action.shortcut} />}
              </Button>
            ))}
            {set.peek === undefined ? null : (
              <Button role="secondary" onClick={() => set.peek?.(current!)}>
                {copy.review.peek}
              </Button>
            )}
            {set.open === undefined ? null : (
              <Button role="secondary" onClick={() => set.open?.(current!)}>
                {copy.review.open}
              </Button>
            )}
          </div>
          {skipped.has(set.keyOf(current!)) ? (
            <p className="text-meta text-muted">{copy.review.wasSkipped}</p>
          ) : null}
        </section>
        {aside === undefined ? null : (
          <aside
            data-ui="record-review.aside"
            aria-label={titleOf(current!)}
            className="min-h-(--size-review-aside) min-w-0 flex-1 rounded-ui-review border border-ui-review-border bg-ui-review-aside p-3"
          >
            {aside(current!)}
          </aside>
        )}
      </div>
    </div>
  );
}
