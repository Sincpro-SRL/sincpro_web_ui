"use client";

import { type RefObject, useEffect, useRef } from "react";

/**
 * Brings what an operation was refused with into view. Goes in the record's `ref`.
 *
 * Save is pressed wherever the person is, and the band that says why it was refused is over the
 * paper: from the foot of a long record the answer was out of sight and the button looked dead.
 *
 * An `error` always answers something the person did. A notice may come on its own —read later,
 * written by a condition—, so only one that came with a save is its answer: somebody else saved
 * first. And nothing moves when something in sight says it already: the field that was refused.
 */
export function useRefusalInView({
  error,
  notices,
  isSaving,
}: {
  error: string | null;
  /** How many notices block the record. */
  notices: number;
  isSaving: boolean;
}): RefObject<HTMLElement | null> {
  const record = useRef<HTMLElement>(null);
  const known = useRef({ error, notices, wasSaving: false });
  useEffect(() => {
    /* Each save is another question, even when it is refused with the same words. */
    if (isSaving) {
      known.current = { ...known.current, error: null, wasSaving: true };
      return;
    }
    const before = known.current;
    known.current = { error, notices, wasSaving: false };
    const isRefused =
      (error !== null && error !== before.error) ||
      (before.wasSaving && notices > before.notices);
    const band = record.current?.querySelector("[data-record-blocking]");
    if (!isRefused || !band || typeof IntersectionObserver === "undefined") return;
    const sight = new IntersectionObserver((said) => {
      sight.disconnect();
      if (!said.some((one) => one.isIntersecting)) band.scrollIntoView({ block: "nearest" });
    });
    for (const one of [band, ...(record.current?.querySelectorAll("[role='alert']") ?? [])])
      sight.observe(one);
  }, [error, notices, isSaving]);
  return record;
}
