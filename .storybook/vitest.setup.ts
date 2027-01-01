import { afterEach, beforeEach } from "vitest";
import { cdp } from "vitest/browser";

import { paper } from "../stories/support/paper";

/*
 * What the file before left in Chrome is let go before this one is opened. Each leaves hundreds of
 * handles open until Chrome collects them on its own, which it did late: at some 16 000 it closed, a
 * different story each time and every test green — «Browser connection was closed», 5 runs of 25 on
 * the CI runner. Asked for here they stay under 700, and none of 25 closed.
 */
(globalThis as { gc?: () => void }).gc?.();

/* A stylesheet for paper is only true on paper, and only the runner can put the page there. */
paper.emulate = async (media) => {
  const session = cdp() as { send: (method: string, options: object) => Promise<unknown> };
  await session.send("Emulation.setEmulatedMedia", { media });
};

/**
 * Context: a story that renders and logs an error is a broken story — React's key warnings, a
 * failed prop type, a hook misuse. The old smoke failed on them; so does this: every
 * `console.error` and `console.warn` during a story fails it, except what the page prints and
 * says nothing about the story.
 */
const NOISE = [
  /favicon/i,
  /Failed to load resource.*404/i,
  /Download the React DevTools/i,
  /*
   * About the HARNESS, not the story. testing-library turns React's act environment off while
   * it waits (`findBy…`, `waitFor`, user-event); a suspended view that resolves inside that
   * window — the composer's `ViewHost` loads every view through `lazy()` — makes React warn
   * from `pingSuspendedRoot` that an act is in progress with the flag off. The view resolving
   * is correct behaviour; when it lands in the window is timing. On the CI runner it landed
   * there every time («CRM · Oportunidad», run 41908089097) and failed `main`.
   */
  /The current testing environment is not configured to support act/,
  /*
   * The harness again. An option marked while typing takes the focus from the box by React Aria's
   * hand, a `blur` it makes itself, and user-event answers it with the `change` of a box that is left:
   * an `act` inside the one that is still drawing. No browser sends that `change`.
   */
  /inside a test was not wrapped in act/,
  /suspended inside an `act` scope/,
  /* What pdf.js writes besides answering that a file is no PDF: the story is about that answer. */
  /InvalidPDFException/,
  /* What React says of an error that was held: the story of a browser too old for pdf.js. */
  /getOrInsertComputed is not a function/,
  /*
   * Not an error: something that measures itself grew in the frame it was measured in — the
   * calendar does, so that it is never painted at the wrong height —, and whatever measures the
   * box around it is told one frame later. The browser says so through `window.onerror`.
   */
  /ResizeObserver loop completed with undelivered notifications/,
];

let said: string[] = [];
const original = { error: console.error, warn: console.warn };

beforeEach(() => {
  said = [];
  for (const level of ["error", "warn"] as const) {
    console[level] = (...args: unknown[]) => {
      const text = args.map(String).join(" ");
      if (!NOISE.some((pattern) => pattern.test(text))) said.push(`${level}: ${text}`);
      original[level](...args);
    };
  }
});

afterEach(() => {
  console.error = original.error;
  console.warn = original.warn;
  if (said.length > 0)
    throw new Error(`the story logged:\n${said.join("\n").slice(0, 2000)}`);
});
