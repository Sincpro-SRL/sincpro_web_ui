"use client";

import { type RefObject, useEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/* ==================================================================== *
 *  ON PAPER — a screen that somebody prints.
 *
 *  Context: an ERP prints every day — a delivery note, a count sheet, the list for the
 *  meeting — and «print» was the browser's, over a screen made of boxes that scroll: a table
 *  of five thousand rows came out as thirty-four rows and a hundred and eighty blank sheets,
 *  because only the rows in view exist. Three pieces answer it:
 *
 *    · the sheet at the end of `tokens.css` (`@media print`): what acts is not printed, what
 *      scrolls opens, a table repeats its header and never cuts a row, and the paper is
 *      white in either theme;
 *    · `usePrinting()`: a piece that draws only what is in view draws everything for it;
 *    · `printElement(node)`: ONE thing of the screen — the label, the ticket, the document in
 *      a dialog — and nothing around it.
 *
 *  A document with a fixed form — an invoice for the tax office — is still the server's PDF.
 * ==================================================================== */

/** What a node says about the paper: see ON PAPER in `tokens.css`. */
const PRINT = "data-print";

const listeners = new Set<() => void>();
const targets: RefObject<Element | null>[] = [];
let printing = false;

/* What the last print marked, and how to take it back: one at a time, because the marks of one
   that never ended would leave the next with two things to print. */
let undo: (() => void) | null = null;
/* `afterprint` does not always come —a browser inside another application, a sheet that was
   dismissed—. The person touching the page again says the same: with the print dialog open
   nobody can. */
const ENDS = ["afterprint", "pointerdown", "keydown"] as const;

function begin(taken: () => void) {
  release();
  undo = taken;
  for (const end of ENDS) window.addEventListener(end, release, true);
}
function release() {
  for (const end of ENDS) window.removeEventListener(end, release, true);
  const taken = undo;
  undo = null;
  taken?.();
}

/* Drawn before the listener returns: `window.print()` takes the page as it is right after
   `beforeprint`, and a state update left for later arrives with the paper already out. */
function say(next: boolean) {
  if (printing === next) return;
  printing = next;
  flushSync(() => {
    for (const listener of listeners) listener();
  });
}
const before = () => {
  /* What the application asked for (`printElement`) goes before what is open. */
  const [target] = targets.flatMap((one) => one.current ?? []).reverse();
  if (target !== undefined && document.querySelector(`[${PRINT}="only"]`) === null) {
    begin(printOnly(target));
  }
  say(true);
};
const after = () => {
  release();
  say(false);
};

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener("beforeprint", before);
    window.removeEventListener("afterprint", after);
    printing = false;
  };
}

/** Whether the page is being taken to paper right now: what is drawn on demand — the rows in
 *  view, a folded section — is drawn whole while it is `true`. */
export function usePrinting(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => printing,
    () => false,
  );
}

/**
 * While it is on screen, the browser's own print (Ctrl+P) takes only this: a dialog over a list
 * is what the person is reading, and the view with the focus is the one of a workspace. With
 * several, the last one to appear — the one on top. `enabled: false` leaves it out: a dialog
 * that is closed, a view without the focus.
 */
export function usePrintTarget(
  target: RefObject<Element | null>,
  { enabled = true }: { enabled?: boolean } = {},
): void {
  useEffect(() => {
    if (!enabled) return;
    targets.push(target);
    const leave = subscribe(() => {});
    return () => {
      targets.splice(targets.indexOf(target), 1);
      leave();
    };
  }, [target, enabled]);
}

/**
 * Leaves `element` as the only thing of the page that reaches the paper, however deep it is and
 * whatever its boxes do — a view inside a workspace, a document in a dialog. Returns the undo.
 *
 * Context: the usual way copies the node into a hidden frame, and the copy loses what React
 * drew after — a canvas, a chosen value — and the styles that hang from its ancestors. Here the
 * page itself is marked: what is not on the way to the element is left out, and what is stops
 * scrolling and placing.
 */
export function printOnly(element: Element): () => void {
  const marked: { node: Element; was: string | null }[] = [];
  const mark = (node: Element, value: string) => {
    marked.push({ node, was: node.getAttribute(PRINT) });
    node.setAttribute(PRINT, value);
  };
  mark(element, "only");
  for (let at = element; at.parentElement !== null; at = at.parentElement) {
    for (const beside of at.parentElement.children) {
      if (beside !== at) mark(beside, "none");
    }
    if (at.parentElement === document.body) break;
    mark(at.parentElement, "path");
  }
  return () => {
    for (const { node, was } of marked.reverse()) {
      if (was === null) node.removeAttribute(PRINT);
      else node.setAttribute(PRINT, was);
    }
  };
}

/**
 * Opens the browser's print dialog with ONE element of the page: «Imprimir» on a record, a
 * ticket, a sheet of labels.
 *
 * `title` is what the sheet's header says and the name of the file when it is saved as a PDF —
 * «FAC-2026-0012» and not the name of the application. Nothing on the page — a `ref` not drawn
 * yet — prints nothing.
 */
export function printElement(
  element: Element | null,
  options: { title?: string } = {},
): void {
  if (element === null) return;
  release();
  const unmark = printOnly(element);
  const title = document.title;
  if (options.title !== undefined) document.title = options.title;
  /* Taken back when it ends and not in the next line: on a phone `print()` returns before the
     page is taken. */
  begin(() => {
    unmark();
    if (options.title !== undefined) document.title = title;
  });
  try {
    window.print();
  } catch (error) {
    release();
    throw error;
  }
}
