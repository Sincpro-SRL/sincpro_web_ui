"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { CopyButton } from "@sincpro/web-ui/primitives/value/Copyable";
import { createContext, type ReactNode, type RefObject, useContext } from "react";

/* ==================================================================== *
 *  THE COPY BUTTON OF A FIELD — what is on screen, to the clipboard.
 *
 *  Context: half of what a record shows is there to be pasted somewhere else —
 *  the customer's name into an email, a NIT into the tax portal, a reference
 *  into the bank's site. Selecting it by hand fails on exactly those: a
 *  many2one is a link that OPENS when pressed, a date is three segments, a
 *  number field holds its value in an input. So every `Field` and `DataField`
 *  carries a small copy button next to its label, in read mode and in edit
 *  mode alike, revealed by the pointer or when the field holds the focus. On a
 *  touch screen there is no hover: a value that is READ shows it always, and a
 *  field being written only while it holds the focus — an icon beside every
 *  label of a form, the password's of a sign-in included, was noise. The button is
 *  not a tab stop: Tab walks the controls — the input, the picker, the link —
 *  and a click on the button copies. A stop on every label turns a form of
 *  twelve fields into twenty-four presses.
 *
 *  ── It copies what is SEEN ──────────────────────────────────────────
 *
 *  The field does not know its control's value — the control does — so the
 *  button reads the value area at the moment of the press: the text drawn,
 *  plus what the inputs hold (the name a picker shows, a formatted amount),
 *  skipping placeholders (an empty date's «dd/mm/aaaa»), what is hidden, and
 *  the named icon buttons inside (a chip's «remove», a summary's «i»). What
 *  the person sees is what they paste.
 *
 *  ── On by default, never imposed ────────────────────────────────────
 *
 *  This system gives possibilities; it does not enclose. `copy="…"` copies
 *  something else (the NIT alone, an id the screen does not draw), `copy={false}`
 *  removes the button from one field, and `FieldCopyProvider value={false}`
 *  from a whole form — a login, a wizard where copying means nothing.
 * ==================================================================== */

const FieldCopyContext = createContext(true);

/** Turns the fields' copy buttons on or off for everything inside. On by default. */
export function FieldCopyProvider({
  value,
  children,
}: {
  value: boolean;
  children: ReactNode;
}) {
  return <FieldCopyContext.Provider value={value}>{children}</FieldCopyContext.Provider>;
}

export function useFieldCopy(): boolean {
  return useContext(FieldCopyContext);
}

/** What skipping means: not seen, or not the value. A password while it is hidden is not
 *  SEEN — the dots are — so it is not copied; revealed, it is text like any other. */
const SKIP =
  '[hidden], [aria-hidden="true"], [data-placeholder], .sr-only, button[aria-label], [data-copy-skip], select, input[type="password"]';

/** The text a value area shows, inputs included, placeholders and named buttons left out. */
export function shownText(root: HTMLElement): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? "");
      return;
    }
    if (!(node instanceof HTMLElement) || node.matches(SKIP)) return;
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      if (node.type !== "hidden") parts.push(` ${node.value} `);
      return;
    }
    for (const child of node.childNodes) walk(child);
  };
  walk(root);
  return parts.join("").replace(/\s+/g, " ").trim();
}

/** The button by a field's label. `scope` is the field's value area. */
export function FieldCopy({
  label,
  scope,
  value,
  read,
}: {
  label: string;
  scope: RefObject<HTMLElement | null>;
  /** What to copy instead of what is seen. */
  value?: string;
  /** The value is being read, not written: under a finger the button is always seen. */
  read: boolean;
}) {
  const ui = useUiCopy();
  return (
    <span
      data-copy-skip=""
      className={`inline-flex shrink-0 opacity-0 transition-opacity duration-(--duration-instant) group-hover/field:opacity-100 group-focus-within/field:opacity-100 ${read ? "touch:opacity-100" : ""}`}
    >
      {/* Not a tab stop: the control beside it already is. A click still copies. */}
      <CopyButton
        tabIndex={-1}
        label={fillCopy(ui.copyable.field, { label })}
        value={() => value ?? (scope.current === null ? "" : shownText(scope.current))}
      />
    </span>
  );
}
