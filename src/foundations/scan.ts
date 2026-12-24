"use client";

import { useEffect, useRef } from "react";

/* ==================================================================== *
 *  A SCANNER — the one that types.
 *
 *  Context: the scanner of a warehouse or a till is a keyboard: it types the code in a few
 *  milliseconds and presses Enter. With a box focused that is enough (`SearchField onSubmit`),
 *  and the box lost the focus with the first click: the next code opened a shortcut, moved a
 *  list or pressed the button that was under it. `useScanner` hears it with nothing focused.
 *
 *  ── Told from a person by its speed ─────────────────────────────────
 *
 *  Nobody types six keys with less than fifty milliseconds between them. From the second key
 *  that arrives so, the rest is the scanner's: it reaches no shortcut, no list and —its Enter—
 *  no button.
 *
 *  ── A field being typed in is left alone ────────────────────────────
 *
 *  There the code goes where the person put the cursor, which is what they asked for.
 * ==================================================================== */

/** Milliseconds between two keys of a scanner. A wireless one takes up to thirty. */
export const SCAN_PACE = 50;
/** Shorter than this it could be a person drumming on the keys. */
export const SCAN_LENGTH = 4;

/** What the keys say so far. `feed` answers whether the key is the scanner's, and the code when
 *  it is complete. Plain, apart from the page, so it is tested as it is. */
export function scanKeys(): {
  feed: (key: string, at: number) => { taken: boolean; code: string | null };
} {
  let text = "";
  let last = Number.NEGATIVE_INFINITY;
  return {
    feed(key, at) {
      const fast = at - last <= SCAN_PACE;
      last = at;
      if (key === "Enter" || key === "Tab") {
        const code = fast && text.length >= SCAN_LENGTH ? text : null;
        text = "";
        return { taken: code !== null, code };
      }
      /* Shift comes before a capital: it is not a pause nor a character. */
      if (key.length !== 1) return { taken: false, code: null };
      text = fast ? text + key : key;
      return { taken: text.length > 1, code: null };
    },
  };
}

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select"))
  );
}

/**
 * Hears a scanner while the piece is on screen, whatever has the focus — except a field being
 * typed in, which keeps what is typed.
 *
 * With two on screen —a list under a dialog— both hear it: turn the one behind off with
 * `enabled`.
 */
export function useScanner(
  onScan: (code: string) => void,
  { enabled = true }: { enabled?: boolean } = {},
): void {
  const latest = useRef(onScan);
  useEffect(() => {
    latest.current = onScan;
  });
  useEffect(() => {
    if (!enabled) return;
    const keys = scanKeys();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || typing(event.target)) return;
      const { taken, code } = keys.feed(event.key, event.timeStamp);
      if (!taken) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (code !== null) latest.current(code);
    };
    /* On the way down: a list or a shortcut would have acted on the key by the time it came up. */
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled]);
}
