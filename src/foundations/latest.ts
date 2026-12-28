"use client";

import { type RefObject, useInsertionEffect, useRef } from "react";

/**
 * THE LATEST VALUE, for what runs later: a press, a timer, a listener of the document.
 *
 *     const latest = useLatest({ rows, onOpen });
 *     const open = useCallback((id: string) => latest.current.onOpen(id), [latest]);
 *
 * Context: a handler that closes over its render runs with what THAT render knew. Handing a new
 * one on every render keeps it true, and draws again everything it is handed to: a table of
 * eighty rows was drawn whole because its `onClick` was another function. With this there is ONE
 * function for the life of the component, and it reads what the last render left.
 *
 * It is written when React commits and never while rendering: a render React throws away
 * (another one arrived, something suspended) would leave a value nobody saw. And before any
 * other effect, so an effect or a `ref` of the same commit already reads the new one.
 *
 * To be read when something HAPPENS. What is drawn comes from props and state: a value read from
 * here while rendering is the one of the render before.
 */
export function useLatest<T>(value: T): Readonly<RefObject<T>> {
  const latest = useRef(value);
  useInsertionEffect(() => {
    latest.current = value;
  });
  return latest;
}
