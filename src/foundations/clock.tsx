"use client";

import { tickerOf } from "@sincpro/web-ui/foundations/ticker";
import { useSyncExternalStore } from "react";

/** The time now, in epoch milliseconds, refreshed every `every` ms (a second by default) — or
 *  `null` on the server and while hydrating. For what has to be read live: a ticket waiting in
 *  the kitchen, a case under an SLA, the line of «now» on a planning.
 *
 *  Context: on the server and during hydration there is no «now» the two sides agree on: it
 *  answers `null`, the piece draws nothing in its place, and the time appears on the first
 *  render of the browser's — the same rule as anything only a browser can draw (`RecordGantt`). */
export function useNow(every = 1000): number | null {
  const ticker = tickerOf(every);
  return useSyncExternalStore(ticker.subscribe, ticker.now, serverNow);
}

const serverNow = (): null => null;
