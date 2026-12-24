"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/* The tours that want to be open, in the order they asked. A tour is a modal that explains one
   thing at a time: two at once — the frame's welcome and the tour of the screen a link opened —
   are two veils and two cards over each other. The first one is drawn; the rest wait. */
const line: symbol[] = [];
const watching = new Set<() => void>();

function changed() {
  for (const read of [...watching]) read();
}

function watch(read: () => void) {
  watching.add(read);
  return () => void watching.delete(read);
}

/** Whether a tour that asks to be open may be drawn now. */
export function useTurn(asks: boolean): boolean {
  const [me] = useState(() => Symbol("guide"));
  useEffect(() => {
    if (!asks) return;
    line.push(me);
    changed();
    return () => {
      line.splice(line.indexOf(me), 1);
      changed();
    };
  }, [asks, me]);
  const isFirst = useSyncExternalStore(
    watch,
    () => line[0] === me,
    () => false,
  );
  return asks && isFirst;
}
