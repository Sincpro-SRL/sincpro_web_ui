"use client";

import { useEffect, useState } from "react";

/**
 * A field of choices opens its list when the person ARRIVES at it or types, and on nothing else.
 *
 *     const arrival = useOpensOnArrival();
 *     <ComboBox menuTrigger={arrival.menuTrigger}>
 *       <Input onFocus={arrival.arrived} />
 *     onBrowseAll: () => { arrival.left(); … }
 *
 * Context: two things that are not the person looked like them to React Aria, and the list opened by
 * itself over what had just been answered, covering the button about to be pressed:
 *
 * - «see all…» and «create and edit…» open a window, and a window that closes gives the focus back
 *   to where it was: a focus like any other (`left`). Typing or an arrow opens it, as after Escape.
 * - the name of what was chosen there is written in the field, which has the focus: a text that
 *   changed, like a typed one (`named`).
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
    arrived: () => setAway(false),
    /** The field is writing the chosen name itself, in this render. */
    named: () => setWritten(true),
  };
}
