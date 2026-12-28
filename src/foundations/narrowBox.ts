"use client";

import { HANDHELD_WIDTH } from "@sincpro/web-ui/foundations/layout";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/**
 * Whether a box is as narrow as a phone (`--container-handheld`), to choose in code what a
 * container query cannot: a `<table>` or a stack of cards.
 *
 *     const { box, isNarrow } = useNarrowBox<HTMLDivElement>();
 *     return <div ref={box}>{isNarrow ? <Cards /> : <Table />}</div>;
 *
 * Context: the width of the BOX decides, not the window's: a drawer on a wide screen is as narrow
 * as a phone. It is measured before paint — waiting for the observer's first report drew the
 * table and swapped it a frame later, so a click on a row landed on a detached `<tr>` —, as it is
 * laid out and not as it looks: a window that opens growing is not narrow while it grows. And a
 * box that measures zero is hidden, a tab nobody opened yet: it keeps what it had.
 *
 * `isAsked: false` measures nothing and is never narrow, for a piece whose shape was forced.
 */
export function useNarrowBox<Box extends HTMLElement>({
  isAsked = true,
}: { isAsked?: boolean } = {}): { box: RefObject<Box | null>; isNarrow: boolean } {
  const box = useRef<Box>(null);
  const [isNarrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const node = box.current;
    if (!isAsked || node === null) return;
    const measure = () => {
      if (node.clientWidth > 0) setNarrow(node.clientWidth < HANDHELD_WIDTH);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isAsked]);
  return { box, isNarrow: isAsked && isNarrow };
}
