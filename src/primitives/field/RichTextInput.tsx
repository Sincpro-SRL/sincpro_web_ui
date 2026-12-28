"use client";

import { useFieldIds, useFormMode } from "@sincpro/web-ui/foundations/form";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { ControlProps } from "@sincpro/web-ui/primitives/field/Field";
import type {
  MentionItem,
  RichTextImages,
} from "@sincpro/web-ui/primitives/field/RichTextEditor";
import { RichTextValue } from "@sincpro/web-ui/primitives/value/RichText";
import type { EmbedProvider } from "@sincpro/web-ui/primitives/value/richTextPolicy";
import { Suspense } from "react";

/* The editor (Tiptap + ProseMirror) is its own chunk: fetched the first time a rich-text
   field is EDITED, never by a record that is only read. */
const RichTextEditor = lazyComponent(() =>
  import("@sincpro/web-ui/primitives/field/RichTextEditor").then((one) => one.RichTextEditor),
);

/**
 * Formatted text — a description, the notes of an order, the body of an email: an Odoo `html`
 * field. The value is HTML in and HTML out.
 *
 * Context: Tiptap (ProseMirror) underneath because it is headless — the toolbar is the
 * system's own `Toolbar` of `IconButton`s, so the editor looks like every other control —
 * and because it reads and writes HTML, which is what the engine stores. The editor is a
 * separate chunk loaded only on editing; until it arrives, a box of the editor's size holds
 * the place so the form does not jump.
 *
 * Read mode never mounts an editor: it draws `RichTextValue`, the same HTML CLEANED of
 * anything that runs (DOMPurify), in the same `rich-text` style the editor uses — so what is
 * written is what is read, line for line.
 *
 * `toolbar` picks how much to offer: `full` (headings, quote, table, undo), `basic` (bold,
 * italic, lists, link — a comment), `none` (only the keyboard shortcuts). `mentions` turns on
 * «@»: the application answers who matches what was typed. `onEnter` makes Enter send — a
 * chat — and Shift+Enter keeps the new paragraph. `insert` drops a character at the caret
 * (an emoji chosen outside the editor) and `onInserted` lets the caller clear it.
 *
 * An article needs more, and asks for it: `images` adds pictures — the toolbar's button, a
 * paste, a drop — each handed to the application's `upload`, which stores it and answers its
 * address; `embeds` adds the player of a YouTube (`youtube-nocookie.com`) or Vimeo video by
 * its address. Without them, the field is what it was. Read mode draws the players of the
 * same `embeds`.
 */
export function RichTextInput({
  id: ownId,
  value,
  onChange,
  placeholder,
  describedBy: ownDescribedBy,
  invalid: ownInvalid,
  disabled = false,
  mode,
  toolbar = "full",
  mentions,
  images,
  embeds,
  onEnter,
  insert,
  onInserted,
  "aria-label": ariaLabel,
}: ControlProps & {
  /** HTML. `""` is empty. */
  value: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  toolbar?: "full" | "basic" | "none";
  /** Who can be mentioned with «@», for what was typed after it. */
  mentions?: (query: string) => readonly MentionItem[] | Promise<readonly MentionItem[]>;
  /** Pictures in the text: the application stores each one (`upload`) and answers where. */
  images?: RichTextImages;
  /** The video hosts whose players may be added by address, e.g. `["youtube", "vimeo"]`. */
  embeds?: readonly EmbedProvider[];
  /** Enter sends. Shift+Enter stays a new paragraph. Absent = Enter is a new paragraph. */
  onEnter?: () => void;
  /** Inserted at the caret. Clear it from `onInserted`, or the same character will not insert again. */
  insert?: string;
  onInserted?: () => void;
}) {
  const { id, labelledBy, describedBy, invalid } = useFieldIds({
    id: ownId,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });

  if (useFormMode(mode) === "read") return <RichTextValue value={value} embeds={embeds} />;

  return (
    <Suspense
      fallback={
        <div
          aria-busy="true"
          className="h-32 w-full min-w-0 animate-reveal-late rounded-control border border-line-strong bg-ground"
        />
      }
    >
      <RichTextEditor
        id={id}
        labelledBy={labelledBy}
        describedBy={describedBy}
        invalid={invalid}
        ariaLabel={ariaLabel}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        toolbar={toolbar}
        mentions={mentions}
        images={images}
        embeds={embeds}
        onEnter={onEnter}
        insert={insert}
        onInserted={onInserted}
      />
    </Suspense>
  );
}

export type { EmbedProvider, MentionItem, RichTextImages };
