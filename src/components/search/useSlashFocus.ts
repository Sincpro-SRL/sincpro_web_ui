"use client";

import { type RefObject, useEffect } from "react";

/* «/» goes to the search — GitHub's key, Gmail's, Linear's. With several bars on screen (a
   reconciliation's panes, a chooser over a list) the last mounted that is SEEN answers, the
   way shortcuts stack. Its own listener and not `useShortcuts`: on a Spanish keyboard «/» is
   Shift+7, and a combination there matches its modifiers exactly. */
const slashBars: { current: HTMLInputElement | null }[] = [];

function typingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT")
  );
}

function onSlash(event: KeyboardEvent) {
  if (
    event.key !== "/" ||
    event.defaultPrevented ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    typingIn(event.target)
  )
    return;
  for (let at = slashBars.length - 1; at >= 0; at--) {
    const field = slashBars[at]!.current;
    /* Seen and not behind a modal: a bar under an open dialog is not where «/» should land. */
    if (
      field !== null &&
      field.getClientRects().length > 0 &&
      field.closest("[aria-hidden='true'], [inert]") === null
    ) {
      event.preventDefault();
      field.focus();
      return;
    }
  }
}

/** «/» from anywhere that is not a field takes the focus to this one. */
export function useSlashFocus(
  field: RefObject<HTMLInputElement | null>,
  isOn: boolean,
): void {
  useEffect(() => {
    if (!isOn) return;
    slashBars.push(field);
    if (slashBars.length === 1) window.addEventListener("keydown", onSlash);
    return () => {
      const where = slashBars.indexOf(field);
      if (where >= 0) slashBars.splice(where, 1);
      if (slashBars.length === 0) window.removeEventListener("keydown", onSlash);
    };
  }, [field, isOn]);
}
