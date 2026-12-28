/* ==================================================================== *
 *  THE TICKER — the one source of «now» everyone who reads it at the same pace shares.
 *
 *  Context: forty tickets with forty `setInterval`s re-render forty times a second, out of
 *  step with each other. ONE ticking source per interval is shared by everyone reading it, so
 *  a board re-renders once a second and every timer turns at the same instant.
 *
 *  Plain and without React: `useNow` (`clock.tsx`) subscribes a component to it.
 * ==================================================================== */

export type Ticker = Readonly<{
  /** Runs `listener` on every tick, until what it answers is called. The first one starts the
   *  timer and the last one to leave stops it. */
  subscribe: (listener: () => void) => () => void;
  /** The time at the last tick, in epoch milliseconds: the same answer between two ticks. */
  now: () => number;
}>;

const tickers = new Map<number, Ticker>();

/** The ticker of this pace, in milliseconds: always the same one. */
export function tickerOf(every: number): Ticker {
  const running = tickers.get(every);
  if (running !== undefined) return running;
  const ticker = createTicker(every);
  tickers.set(every, ticker);
  return ticker;
}

function createTicker(every: number): Ticker {
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setInterval> | undefined;
  let last = Date.now();
  return {
    subscribe(listener) {
      listeners.add(listener);
      timer ??= setInterval(() => {
        last = Date.now();
        for (const one of listeners) one();
      }, every);
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        clearInterval(timer);
        timer = undefined;
      };
    },
    now() {
      /* Stopped, its last tick is as old as the last screen that read it: the line of «now» of a
         planning opened at three said nine, for the minute its first tick took. */
      if (timer === undefined && Date.now() - last >= every) last = Date.now();
      return last;
    },
  };
}
