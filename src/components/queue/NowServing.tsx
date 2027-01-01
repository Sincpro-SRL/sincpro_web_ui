"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import type { ReactNode } from "react";

export type NowServingTicket = {
  /** The number on the ticket. Never a person's name. */
  token: string;
  /** Which counter is serving it. */
  counter: string;
};

export type NowServingProps = {
  current?: NowServingTicket | null;
  recent?: readonly string[];
  waiting?: number;
  /** The call gesture, usually `CallNext`, drawn inside the same panel. */
  action?: ReactNode;
  /** `card` sits beside a list. `wall` is the screen read from across the room. */
  look?: "card" | "wall";
};

/**
 * The now-serving display: a large number, the counter, the last calls. Read from across
 * the room. It does not show a name or a phone — those stay in the application, with the
 * numbering and the voice.
 *
 * Context: the working queue is still a `List` (board, elapsed, tiles). This is the piece
 * that repeats and is not domain: the television of «now serving». Used alone, on a kiosk,
 * or beside the till's list.
 */
export function NowServing({
  current,
  recent = [],
  waiting,
  action,
  look = "card",
}: NowServingProps) {
  const copy = useUiCopy();
  const wall = look === "wall";
  return (
    <section
      data-ui="now-serving"
      data-look={look}
      className={`flex min-w-0 max-w-full flex-col items-center gap-4 rounded-ui-serving border border-ui-serving-border bg-ui-serving text-center ${
        wall ? "w-full px-10 py-10" : "w-(--container-serving) px-8 py-6"
      }`}
      aria-live="polite"
    >
      <p className="text-micro font-medium tracking-wide text-muted uppercase">
        {copy.queue.nowServing}
      </p>
      {current === undefined || current === null ? (
        <p className="text-lead text-muted">{copy.queue.idle}</p>
      ) : (
        <>
          <p
            data-ui="now-serving.token"
            className={`font-semibold tracking-tight text-ink ${wall ? "text-hero" : "text-display"}`}
          >
            {current.token}
          </p>
          <p data-ui="now-serving.counter" className="text-lead text-ink">
            {current.counter}
          </p>
        </>
      )}
      {waiting === undefined ? null : (
        <p className="text-meta text-muted">
          {fillCopy(copy.queue.waiting, { count: waiting })}
        </p>
      )}
      {recent.length === 0 ? null : (
        <div data-ui="now-serving.recent" className="flex flex-col gap-2">
          <p className="text-micro text-muted">{copy.queue.recent}</p>
          <ol className="flex flex-wrap justify-center gap-2">
            {/* A number nobody came for is called again: the same one may be there twice. */}
            {recent.map((token, at) => (
              <li
                key={`${String(recent.length - at)} ${token}`}
                className="rounded-ui-tag border border-line bg-ground px-2.5 py-0.5 text-meta text-ink"
              >
                {token}
              </li>
            ))}
          </ol>
        </div>
      )}
      {action === undefined ? null : (
        <div data-ui="now-serving.action" className="pt-1">
          {action}
        </div>
      )}
    </section>
  );
}
