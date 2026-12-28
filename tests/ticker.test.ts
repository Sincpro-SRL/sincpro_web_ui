import assert from "node:assert/strict";

import { tickerOf } from "@sincpro/web-ui/foundations/ticker";
import { afterEach, beforeEach, test, vi } from "vitest";

/**
 * Context: one timer per pace, shared by everyone who reads it. What nobody reads does not tick,
 * and its last tick grows old: whoever reads it next is told the time it is, not that one.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-28T09:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

test("everyone at the same pace shares one timer, and it stops with the last", () => {
  const ticker = tickerOf(MINUTE);
  assert.equal(tickerOf(MINUTE), ticker);
  const heard: string[] = [];
  const leaveFirst = ticker.subscribe(() => heard.push("first"));
  const leaveSecond = ticker.subscribe(() => heard.push("second"));
  assert.equal(vi.getTimerCount(), 1);
  vi.advanceTimersByTime(MINUTE);
  assert.deepEqual(heard, ["first", "second"]);
  leaveFirst();
  assert.equal(vi.getTimerCount(), 1);
  leaveSecond();
  assert.equal(vi.getTimerCount(), 0);
});

test("between two ticks it answers the same: React reads it twice in a render", () => {
  const ticker = tickerOf(2 * MINUTE);
  const leave = ticker.subscribe(() => {});
  const first = ticker.now();
  vi.advanceTimersByTime(MINUTE);
  assert.equal(ticker.now(), first);
  vi.advanceTimersByTime(MINUTE);
  assert.equal(ticker.now(), first + 2 * MINUTE);
  leave();
});

test("read again hours later, it says the time it is and not its last tick", () => {
  const ticker = tickerOf(3 * MINUTE);
  const leave = ticker.subscribe(() => {});
  vi.advanceTimersByTime(3 * MINUTE);
  leave();
  vi.advanceTimersByTime(6 * HOUR);
  assert.equal(ticker.now(), Date.now());
});
