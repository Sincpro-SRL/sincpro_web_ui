"use client";

import { useCallback, useRef, useState } from "react";

/**
 * A PRESS THAT WAITS FOR ITS ANSWER: what is running, and that nothing else starts meanwhile.
 *
 *     const { isBusy, run } = useBusy();
 *     <IconButton busy={isBusy} onClick={() => void run(() => onDone(plan))} />
 *
 *     // A row of buttons says WHICH one is waiting.
 *     const { busyWith, run } = useBusy<string>();
 *     <Button busy={busyWith === action.id} onClick={() => void run(() => act(action), action.id)} />
 *
 * Context: five pieces wrote the same `useState`, `try` and `finally`, and one of them forgot to
 * refuse the second press. The refusal is read from a ref and not from the state: two presses of
 * the same frame both see the state of the render before.
 *
 * What fails leaves through the promise: a piece that has something to say about it catches it,
 * and one that does not lets it reach the application's error reporter. Swallowed here, a press
 * that did nothing would look like one that worked.
 */
export function useBusy<Key = true>() {
  const [busyWith, setBusyWith] = useState<Key | true | null>(null);
  const isRunning = useRef(false);
  const run = useCallback(async (work: () => unknown, key: Key | true = true) => {
    if (isRunning.current) return;
    isRunning.current = true;
    setBusyWith(() => key);
    try {
      await work();
    } finally {
      isRunning.current = false;
      setBusyWith(null);
    }
  }, []);
  return { isBusy: busyWith !== null, busyWith, run };
}
