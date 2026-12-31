"use client";

import { isCursorPlaced } from "@sincpro/web-ui/foundations/cursor";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

/**
 * A field of choices opens its list when the person ARRIVES at it or types, and on nothing else.
 *
 *     const arrival = useOpensOnArrival();
 *     <ComboBox menuTrigger={arrival.menuTrigger}>
 *       <Input onFocusCapture={arrival.comes} onFocus={arrival.arrived} />
 *     onBrowseAll: () => { arrival.left(); … }
 *
 * Context: three things that are not the person looked like them to React Aria, and the list opened
 * by itself over what had just been answered, covering the button about to be pressed:
 *
 * - «see all…» and «create and edit…» open a window, and a window that closes gives the focus back
 *   to where it was: a focus like any other (`left`). Typing or an arrow opens it, as after Escape.
 * - the name of what was chosen there is written in the field, which has the focus: a text that
 *   changed, like a typed one (`named`).
 * - a screen that opens puts the cursor in its first field (`placeCursor`): `comes` is asked before
 *   React Aria hears of the focus, and has drawn the field again by then.
 */
export function useOpensOnArrival() {
  const [away, setAway] = useState(false);
  const [written, setWritten] = useState(false);
  // For the one render the name is written in: React Aria compares the text of each with the last.
  useEffect(() => {
    if (written) setWritten(false);
  }, [written]);
  return {
    menuTrigger: written
      ? ("manual" as const)
      : away
        ? ("input" as const)
        : ("focus" as const),
    /** The field sent the person to a window: the next focus is that window giving it back. */
    left: () => setAway(true),
    /** The focus is on its way, and React Aria has not heard of it. */
    comes: () => {
      if (isCursorPlaced()) flushSync(() => setAway(true));
    },
    arrived: () => setAway(false),
    /** The field is writing the chosen name itself, in this render. */
    named: () => setWritten(true),
  };
}
