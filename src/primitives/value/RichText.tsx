"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  isRichTextEmpty,
  richTextPlain,
} from "@sincpro/web-ui/primitives/value/richTextPlain";
import {
  type EmbedProvider,
  type RichTextPolicyOptions,
  sanitizeRichTextWith,
} from "@sincpro/web-ui/primitives/value/richTextPolicy";
import DOMPurify from "dompurify";
import { useSyncExternalStore } from "react";

/* ==================================================================== *
 *  RICH TEXT, READ — the HTML of a note shown as what it says.
 *
 *  Context: this HTML comes from people (a description pasted from an email)
 *  and from engines (an Odoo `html` field), and either can carry a script, an
 *  `onerror`, a `javascript:` link. So it is never put on the page as it came:
 *  DOMPurify keeps the text and its structure (paragraphs, headings, lists,
 *  links, tables, a mention) and drops everything that runs. A link always
 *  opens in another tab, without handing that tab our window.
 *
 *  ── On the server there is no DOM to clean with ─────────────────────
 *
 *  DOMPurify needs a document. Without one (server rendering, a Node test), the
 *  safe answer is the TEXT, tags removed and escaped by React — never the HTML
 *  unchecked. The browser then upgrades it to the cleaned HTML; the switch goes
 *  through `useSyncExternalStore`, so hydration does not see two different trees.
 *
 *  ── Unless the server already cleaned it (`sanitized`) ──────────────
 *
 *  An article read by a search engine, or by anyone before the scripts arrive,
 *  needs its headings, images and video in the server's HTML. `sanitized` is
 *  the application saying «this HTML was cleaned by a server I trust, under the
 *  same policy» (`richTextPolicy.ts`): then the server render draws it AS HTML.
 *  It is a contract, not a check — on the server nothing can verify it, so a
 *  value that skipped that cleaning runs in the reader's page. The browser does
 *  not take the word for it: once hydrated, the value is cleaned by DOMPurify
 *  again, as without the flag. If the server's cleaning produced the same
 *  string (`sanitizeRichTextWith` with the same options does), nothing moves.
 * ==================================================================== */

/** The HTML with everything that runs taken out, or `null` where there is no DOM to do it.
 *  `embeds` lets the players of those video hosts through (`richTextPolicy.ts`). */
export function sanitizeRichText(
  html: string,
  options: RichTextPolicyOptions = {},
): string | null {
  if (typeof window === "undefined" || !DOMPurify.isSupported) return null;
  return sanitizeRichTextWith(DOMPurify, html, options);
}

/* `richTextPlain` and `isRichTextEmpty` are plain functions (`richTextPlain.ts`), without the
   directive, so a server component reads them; re-exported so every path that read them here
   keeps reading them. `sanitizeRichText` stays: DOMPurify needs a DOM. */
export { isRichTextEmpty, richTextPlain };

const subscribe = () => () => {};

/** The HTML of a note, read: cleaned, in the system's text style (`rich-text` in tokens.css). */
export function RichTextValue({
  value,
  embeds,
  sanitized = false,
}: {
  value: string | null | undefined;
  /** The video hosts whose players are drawn (`RichTextInput embeds`). Without it, no iframe. */
  embeds?: readonly EmbedProvider[];
  /**
   * The HTML was ALREADY cleaned by a trusted server under the rich text's policy
   * (`sanitizeRichTextWith`, or the same allow-list in the backend): draw it as HTML on the
   * server render too, instead of its plain words. The browser cleans it again anyway. Never
   * set it for HTML that reaches the page without that cleaning — on the server it is drawn
   * as it comes.
   */
  sanitized?: boolean;
}) {
  const unset = useUiCopy().field.unset;
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (isRichTextEmpty(value)) {
    return <span className="text-meta text-muted italic">{unset}</span>;
  }
  const html = value ?? "";
  const clean = inBrowser
    ? sanitizeRichText(html, { embeds })
    : sanitized
      ? /* Cleaned by the server, by the application's word (`sanitized`, above). */
        html
      : null;
  if (clean === null) return <p className="rich-text">{richTextPlain(html)}</p>;
  /* Cleaned by DOMPurify just above, with the tags and URLs of `richTextPolicy.ts` — or, on
     the server render, by the server the application vouches for. */
  return <div className="rich-text min-w-0" dangerouslySetInnerHTML={{ __html: clean }} />;
}
