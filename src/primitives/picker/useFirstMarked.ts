"use client";

import { useContext, useEffect } from "react";
import { ComboBoxStateContext } from "react-aria-components";

/**
 * While typing, the first match is MARKED: the row `Enter` and `Tab` take is the one the eye sees
 * tinted, not a guess. Only while the keyboard has not marked another one.
 *
 * Context: `first` is the first option that SAYS what was typed, and `null` when none does. The
 * options searched on a server are those of a moment ago until it answers: with the first of the
 * LIST marked, «Producto 777» and a quick `Enter` added «Producto 1».
 *
 * It reads the combobox around it, so it is called by a component drawn inside one.
 */
export function useFirstMarked(first: string | null) {
  const state = useContext(ComboBoxStateContext);
  const open = state?.isOpen === true;
  useEffect(() => {
    if (state === null || !open || first === null) return;
    const marked = state.selectionManager.focusedKey;
    if (marked === null || state.collection.getItem(marked) === null) {
      state.selectionManager.setFocusedKey(first);
    }
  }, [state, open, first]);
}
