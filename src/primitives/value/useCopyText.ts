"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How a press on «copy» went. `empty`: there was nothing on screen to copy. */
export type CopyOutcome = "done" | "failed" | "empty";

/** How long it is said. Two seconds: enough to see it without the button staying in a state that
 *  is no longer true. */
const SAID_FOR = 2000;

/**
 * Copies a text to the clipboard and says how it went, for two seconds — then nothing.
 *
 * Context: copying has no visible effect, so whoever offers it has to answer, and it can fail:
 * `navigator.clipboard` does not exist outside a secure context, and a browser may ask for a
 * permission that is denied. A button of its own (`CopyButton`) and a row of a table, which
 * answers for the buttons of all its cells, say it the same way.
 */
export function useCopyText(): {
  /** Of the last press, while it is said. */
  readonly outcome: CopyOutcome | undefined;
  copyText: (text: string) => void;
} {
  const [outcome, setOutcome] = useState<CopyOutcome>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /* The press whose answer counts: one that was slow to be allowed does not speak over the next
     one, nor for a button that is gone. */
  const press = useRef(0);

  useEffect(
    () => () => {
      press.current = -1;
      clearTimeout(timer.current);
    },
    [],
  );

  const copyText = useCallback((text: string) => {
    press.current += 1;
    const mine = press.current;
    const say = (how: CopyOutcome) => {
      if (press.current !== mine) return;
      clearTimeout(timer.current);
      setOutcome(how);
      timer.current = setTimeout(() => setOutcome(undefined), SAID_FOR);
    };
    if (text.trim() === "") {
      say("empty");
      return;
    }
    void write(text).then(say);
  }, []);

  return { outcome, copyText };
}

/** Without a clipboard —insecure context, permission denied— it says so instead of pretending it
 *  copied: someone would paste what they had before without knowing. */
async function write(text: string): Promise<CopyOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return "done";
  } catch {
    return "failed";
  }
}
