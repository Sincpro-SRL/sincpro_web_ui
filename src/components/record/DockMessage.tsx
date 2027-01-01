"use client";

import type { DockMoment } from "@sincpro/web-ui/components/record/dock";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Tooltip, TooltipTrigger } from "@sincpro/web-ui/primitives/overlay/Tooltip";
import { DOT_TONE } from "@sincpro/web-ui/primitives/tag/dotTone";
import { type ReactNode, useLayoutEffect, useState } from "react";

/* The mark in each tone when it is an icon; the dot is `Tag`'s own (`DOT_TONE`). */
const INK: Record<Tone, { canvas: string; chrome: string }> = {
  neutral: { canvas: "text-muted", chrome: "text-chrome-muted" },
  info: { canvas: "text-info", chrome: "text-chrome-link" },
  good: { canvas: "text-good", chrome: "text-chrome-good" },
  warn: { canvas: "text-warn", chrome: "text-chrome-warn" },
  bad: { canvas: "text-bad", chrome: "text-chrome-bad" },
  accent: { canvas: "text-accent", chrome: "text-chrome-accent" },
};

const WHOLE = "@max-handheld/dock:whitespace-normal @max-handheld/dock:text-pretty";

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
 * It gives way first: one row on a phone too, the sentence truncates and the buttons stay —
 * and, cut, it is still read whole: its text and help in a `Tooltip`, on hover and on keyboard
 * focus (`WholeOnDemand`). Nothing cut, nothing added: no tooltip, no extra Tab stop.
 */
export function DockMessage({
  moment,
  detailId,
  whole = false,
}: {
  moment: DockMoment | undefined;
  /** It has a line of its own in a narrow dock: there it is written whole, never cut. */
  whole?: boolean;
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
          <WholeOnDemand text={moment.text} detail={moment.detail}>
            <span
              data-ui="dock.text"
              className={`truncate text-meta font-medium ${whole ? WHOLE : ""} ${surface === "chrome" ? "text-chrome-ink" : "text-ink"}`}
            >
              {moment.text}
            </span>
            {moment.detail === undefined ? null : (
              <span
                id={detailId}
                data-ui="dock.detail"
                className={`truncate text-micro ${whole ? WHOLE : ""} ${surface === "chrome" ? "text-chrome-muted" : "text-muted"}`}
              >
                {moment.detail}
              </span>
            )}
          </WholeOnDemand>
        </span>
      )}
    </>
  );
}

/**
 * The sentence and its help, and — only when one of them is cut — the whole of both in a
 * `Tooltip`. Measured after layout and again on every resize: a pill that widens shows it all
 * and drops the tooltip; one that narrows takes it.
 *
 * Context: cut, the block is a button — a tooltip's trigger must take focus and have a role —
 * that shows it on hover and on keyboard focus, and pins it on a press: the pill is cut mostly
 * on a phone, where nothing hovers. Not cut, it is plain text: no extra Tab stop.
 *
 * The button stretches its lines as the text does (`items-stretch`). Safari up to 18 lays them out
 * at their whole length inside a button: it was cut as a text and whole as a button, turned from
 * one into the other without end, and the record it was in was gone.
 */
function WholeOnDemand({
  text,
  detail,
  children,
}: {
  text: string;
  detail: string | undefined;
  children: ReactNode;
}) {
  // The node by state, not by a ref object: becoming a button mounts a new one, and the
  // measuring has to follow it.
  const [sentence, setSentence] = useState<HTMLElement | null>(null);
  const [isCut, setIsCut] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  useLayoutEffect(() => {
    if (sentence === null) return;
    const measure = () =>
      setIsCut([...sentence.children].some((line) => line.scrollWidth > line.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sentence);
    return () => observer.disconnect();
  }, [sentence, text, detail]);
  const className = "flex min-w-0 flex-col leading-tight";
  if (!isCut)
    return (
      <span ref={setSentence} data-ui="dock.sentence" className={className}>
        {children}
      </span>
    );
  return (
    <TooltipTrigger open={isOpen} onOpenChange={setIsOpen} closeOnPress={false}>
      <button
        ref={setSentence}
        type="button"
        data-ui="dock.sentence"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        className={`${className} cursor-default items-stretch rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        {children}
      </button>
      <Tooltip>
        <span className="block font-medium">{text}</span>
        {detail === undefined ? null : <span className="mt-0.5 block">{detail}</span>}
      </Tooltip>
    </TooltipTrigger>
  );
}
