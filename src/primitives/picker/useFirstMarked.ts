"use client";

import { useContext, useEffect, useRef } from "react";
import { ComboBoxStateContext, type Key } from "react-aria-components";

/**
 * While typing, the first match is MARKED: the row `Enter` and `Tab` take is the one the eye sees
 * tinted, not a guess. Only while the keyboard has not marked another one.
 *
 * Context: `first` is the first option that SAYS what was typed, and `null` when none does. The
 * options searched on a server are those of a moment ago until it answers: with the first of the
 * LIST marked, «Producto 777» and a quick `Enter` added «Producto 1». And its answer may come after
 * a row was marked here: what this marked follows it — «Crear «San»», marked while nothing was
 * listed, gives its place to «Clínica San Gabriel», or `Enter` would make a twin.
 *
 * It reads the combobox around it, so it is called by a component drawn inside one.
 */
export function useFirstMarked(first: string | null) {
  const state = useContext(ComboBoxStateContext);
  const open = state?.isOpen === true;
  /** The row marked here: one marked with an arrow is the person's, and stays. */
  const own = useRef<string | null>(null);
  useEffect(() => {
    if (state === null || !open) {
      // Opened again, the row an arrow marks may be the one marked here the last time: it is theirs.
      own.current = null;
      return;
    }
    const { collection, selectionManager } = state;
    const marked = selectionManager.focusedKey;
    const isListed = (key: Key) => collection.getItem(key) !== null;
    const isTheirs = marked !== null && marked !== own.current && isListed(marked);
    // An option that has just arrived is listed one render later: then it is marked.
    if (isTheirs || marked === first || (first !== null && !isListed(first))) return;
    own.current = first;
    selectionManager.setFocusedKey(first);
  }, [state, open, first]);
}
