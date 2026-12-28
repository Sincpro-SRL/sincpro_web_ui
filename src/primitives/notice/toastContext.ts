"use client";

import type { Tone } from "@sincpro/web-ui/foundations/types";
import { createContext, useContext } from "react";

/* What a piece needs to SAY something in the stack of notices — the notice and the hook — apart
   from what draws it (`Toast.tsx`). A document's lines or a list of files offer «Deshacer» through
   it and render alone when no screen mounted the stack: they do not ship React Aria's region,
   its queue and its timers for that. */

export interface ToastSpec {
  /** What happened, in a sentence that stands on its own. */
  message: string;
  tone?: Tone;
  /** The long detail: the server's reason. It goes underneath and small. */
  detail?: string;
  /** Where to go, or how to undo. «Deshacer», «Ver el pago». With `href` a real
   *  link is drawn —it can be opened in another tab, copied, shared—; with
   *  `onSelect`, a button. Either closes the notice. */
  action?: { label: string; onSelect?: () => void; href?: string };
  /** How long it lives, in ms. `0` = until it is closed. By default: the bad
   *  ones stay, the rest leave after 8 s. */
  duration?: number;
  /** The notice's identity. Two notices with the same key are the SAME one: the
   *  new one replaces the old one in its place, without stacking.
   *
   *  Context: the server sends an import's progress over a channel that can
   *  repeat, and three identical stacked notices are not more information —
   *  they are the same information, three times, taking up the screen. */
  key?: string;
}

export interface ToastApi {
  /** Shows a notice and answers its id, which is what takes it away (`dismiss`). */
  show: (spec: ToastSpec) => number;
  dismiss: (id: number) => void;
}

/** What `ToastProvider` gives to everything below it. */
export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api === null) {
    throw new Error("useToast needs a <ToastProvider> above it in the tree.");
  }
  return api;
}

/** The same API, or `null` when no `ToastProvider` is above. For a component that OFFERS
 *  undo when the screen has a notice stack and still renders alone — in a story, in a test,
 *  in an app that has not mounted the provider yet. */
export function useToastIfAny(): ToastApi | null {
  return useContext(ToastContext);
}
