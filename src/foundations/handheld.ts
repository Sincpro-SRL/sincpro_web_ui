"use client";

import { HANDHELD_WIDTH } from "@sincpro/web-ui/foundations/layout";
import { useSyncExternalStore } from "react";

const query = () => window.matchMedia(`(min-width: ${HANDHELD_WIDTH}px)`);

function watch(changed: () => void) {
  const wide = query();
  wide.addEventListener("change", changed);
  return () => wide.removeEventListener("change", changed);
}

/**
 * Whether the window is a phone's (below `sm`), for a piece that draws ANOTHER thing there and
 * not the same thing narrower.
 *
 * Context: CSS answers most of it (`max-sm:`, a container query) and is preferred: it works on
 * the server. What CSS cannot do is replace a drawing without leaving both in the page, and two
 * copies of a word are two answers to a search of the page. On a server render it is the wide
 * one; the browser corrects it before it paints.
 */
export function useHandheld(): boolean {
  return useSyncExternalStore(
    watch,
    () => !query().matches,
    () => false,
  );
}
