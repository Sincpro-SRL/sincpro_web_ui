"use client";

import type { GuideCloseReason } from "@sincpro/web-ui/components/guide/Guide";
import type { SeenGuides } from "@sincpro/web-ui/components/guide/seen";
import { useCallback, useEffect, useRef, useState } from "react";

/** A tour that is open, and who for: what closes it is written under them, whoever is here now. */
type Run = { readonly id: string; readonly seen: SeenGuides; readonly isAsked: boolean };

/**
 * A tour that opens by itself for whoever has not seen it, and again whenever it is asked for.
 *
 *     const tour = useGuide("generate-dues", {
 *       seen: browserSeenGuides({ owner: person.id }),
 *       after: "welcome",
 *     });
 *     <Button onClick={tour.start}>How it works</Button>
 *     <Guide open={tour.open} onClose={tour.close} steps={STEPS} />
 *
 * Context: `Guide` draws a tour and says how it ended; who saw it, which one goes first and how
 * to ask for it again were written by hand in every application, and forgotten in some — a
 * welcome that greets the same person every morning.
 *
 * 1. Finished, skipped or left with Escape, it counts as seen. A tour none of whose stops was on
 *    screen (`unseen`) does not: it is offered the next time.
 * 2. `after` names the tour that goes first. Whoever arrives without having seen it gets that one
 *    alone, and this one on their next visit to the screen: two in a row are a lesson.
 */
export function useGuide(
  id: string,
  {
    seen,
    after,
    ready = true,
  }: {
    seen: SeenGuides;
    /** The tour that goes first: the welcome of the frame this screen is in. */
    after?: string;
    /** Whether the screen it walks is there: false while it loads, or while nobody is known. */
    ready?: boolean;
  },
): {
  open: boolean;
  /** Opens it, seen or not: what «How it works» does. */
  start: () => void;
  /** `Guide`'s `onClose`. */
  close: (reason: GuideCloseReason) => void;
} {
  const [run, setRun] = useState<Run | null>(null);
  /* Closed while the store was still answering whether to offer it: that answer is old. */
  const isClosed = useRef(false);

  /* Asked once, on arrival: a welcome closed a minute ago does not open this one on top of it. */
  useEffect(() => {
    let isCurrent = true;
    isClosed.current = false;
    const offer = async () => {
      const isNext = after === undefined || (await seen.has(after));
      if (!isNext || (await seen.has(id)) || !isCurrent || isClosed.current) return;
      setRun((open) => open ?? { id, seen, isAsked: false });
    };
    /* A store that does not answer: the tour is there to be asked for, and not forced. */
    offer().catch(() => undefined);
    return () => {
      isCurrent = false;
      setRun(null);
    };
  }, [id, after, seen]);

  const start = useCallback(() => setRun({ id, seen, isAsked: true }), [id, seen]);
  const close = useCallback(
    (reason: GuideCloseReason) => {
      isClosed.current = true;
      setRun(null);
      if (reason === "unseen") return;
      const { id: walked, seen: store } = run ?? { id, seen };
      const remember = async () => store.add(walked);
      remember().catch(() => undefined);
    },
    [id, seen, run],
  );
  const isTheirs = run !== null && run.id === id && run.seen === seen;
  return { open: isTheirs && (run.isAsked || ready), start, close };
}
