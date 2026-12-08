"use client";

import {
  type MessageKind,
  writeANote,
} from "@sincpro/web-ui/components/activity/messageKind";
import {
  ChatComposer,
  type ComposerAttach,
  type ComposerDraft,
} from "@sincpro/web-ui/components/chat/ChatComposer";
import type { ComposerActionSpec } from "@sincpro/web-ui/components/chat/context";
import type { ChatReply, MessageCore } from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { MentionItem } from "@sincpro/web-ui/primitives/field/RichTextInput";
import type { ReactNode } from "react";

/**
 * The box to write in. What gets written is drawn by `Activity`, together with
 * what the system logged — see its note on why the merge is the default.
 *
 * Odoo's chatter —our activity— is two things sharing a column — a log the system writes and a
 * thread people write — and they are usually confused because they sit
 * together. They are not the same: an event is a fact that happened, and a
 * message is somebody's account of it. The system's half never needs a reply
 * box; this half is nothing without one.
 *
 * ── A note is not a message, and the difference is who reads it ─────
 *
 * Odoo splits «log an internal note» from «send a message» and the split is
 * worth keeping: one stays inside, the other leaves. The box is open; the kind
 * is how this text will leave, chosen as a chip in a track: the chosen one lifts
 * and a note washes the whole box warm.
 *
 * ── And who receives it, before you send it ─────────────────────────
 *
 * `recipients` is drawn next to the box for the kinds that leave, and never for an
 * internal note — whose whole definition is that it reaches nobody outside.
 *
 * ── The same composer as the chat ───────────────────────────────────
 *
 * This is `ChatComposer` with the panel's look: the files (`attach`), the voice
 * note (`voice`), the application's actions and «/», mentions — what a record's
 * conversation needed and every application built around the box by hand.
 */

/** A message of the record's activity: the chat's shape, with a looser time and the note. */
export type Message = MessageCore & {
  at: Date | string | number;
  /** An internal note: it stays inside. Drawn differently on purpose. */
  internal?: boolean;
};

/* `MessageKind` and `writeANote` are plain (`messageKind.ts`), without the directive, so a
   server component hands an `Activity` its kinds; re-exported so every path that read them
   here keeps reading them. */
export type { MessageKind };
export { writeANote };

export type MessageComposerProps = {
  /** The ways of writing this record takes. Its own list because it is the
   *  application that knows whether there is WhatsApp, and to whose number.
   *  The first one is selected: the box is open on it. */
  kinds?: readonly MessageKind[];
  /** The words, the way chosen, and the rest of the draft — files, blocks, a voice note. */
  onSend: (body: string, kind: MessageKind, draft: ComposerDraft) => void | Promise<unknown>;
  sending?: boolean;
  /** The box may be empty. A file alone is a message; the application knows one is attached. */
  allowEmpty?: boolean;
  /** Under the box, for whatever else the application attaches. */
  footer?: ReactNode;
  /** Write with bold, italic, lists and links. `onSend` then receives HTML, which the
   *  application stores with `format: "html"`. */
  rich?: boolean;
  /** The quote this text answers. Set it from `Activity`'s `onReply`, and clear it on send. */
  replying?: ChatReply;
  /** Dismiss that quote without sending. */
  onCancelReply?: () => void;
  /** Which characters the emoji button offers. */
  emoji?: readonly string[];
  /** Files: the paperclip, dropping and pasting. They reach `onSend` in the draft. */
  attach?: boolean | ComposerAttach;
  /** A voice note recorded here. */
  voice?: boolean;
  /** What the «+» and «/» offer. The nearest `ChatProvider`'s, when absent. */
  actions?: readonly ComposerActionSpec[];
  /** Who «@» offers. */
  mentions?: (query: string) => readonly MentionItem[] | Promise<readonly MentionItem[]>;
  /** The parts, in your order (`ChatComposer.*`). */
  children?: ReactNode;
};

export function MessageComposer({ kinds, onSend, ...rest }: MessageComposerProps) {
  const copy = useUiCopy();
  /* The default way is built here and not as a module constant: a constant would freeze
     the factory words. */
  const ways = kinds ?? [writeANote(copy)];
  return (
    <ChatComposer
      {...rest}
      look="panel"
      kinds={ways}
      onSend={(text, draft) => onSend(text, draft.kind ?? ways[0]!, draft)}
    />
  );
}
