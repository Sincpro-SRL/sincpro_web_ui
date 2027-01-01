"use client";

import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { type RefObject, useEffect, useSyncExternalStore } from "react";

const unchanging = () => () => {};

/* ==================================================================== *
 *  WRITTEN BEFORE THE PAGE WAS AWAKE.
 *
 *  Context: a page a server draws shows its boxes before React holds them. What is written in
 *  between —by a person quicker than the network, by the browser with a saved username— stands in
 *  the box and nowhere else, and the next drawing puts the value of the state back over it: the
 *  name somebody had just finished vanished, and the button under it asked for a name.
 *
 *  So a box that wakes up tells what it holds and was not drawn with, to the same function a key
 *  tells it to. Only on a page a server drew: in one React draws, a browser that trims what it is
 *  given —the spaces around an email— would pass for somebody writing.
 * ==================================================================== */
export function useWrittenEarly(
  box: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  tell: ((written: string) => void) | undefined,
) {
  const isWaking = useSyncExternalStore(
    unchanging,
    () => false,
    () => true,
  );
  const latest = useLatest(tell);
  useEffect(() => {
    const node = box.current;
    if (!isWaking || node === null || node.value === node.defaultValue) return;
    latest.current?.(node.value);
  }, [box, isWaking, latest]);
}
