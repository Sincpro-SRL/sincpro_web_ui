"use client";

import { type RefObject, useEffect, useState } from "react";

/**
 * A box that can take the whole screen, and whether it has it now.
 *
 *     const screen = useFullscreen(box);
 *     <Button onClick={() => screen.toggle(!screen.isFullscreen)} />
 *
 * Context: the browser is the one that knows — `Escape` leaves without asking anybody —, so what
 * is said is what the document reports and never what was pressed.
 */
export function useFullscreen(box: RefObject<HTMLElement | null>): {
  isFullscreen: boolean;
  toggle: (isAsked: boolean) => void;
} {
  const [isFullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const follow = () => setFullscreen(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", follow);
    return () => document.removeEventListener("fullscreenchange", follow);
  }, [box]);
  return {
    isFullscreen,
    toggle: (isAsked) => {
      if (isAsked) void box.current?.requestFullscreen?.();
      else if (document.fullscreenElement !== null) void document.exitFullscreen();
    },
  };
}
