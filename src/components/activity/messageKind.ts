import { currentCopy, type UiCopy } from "@sincpro/web-ui/foundations/uiCopy";

/* Without `"use client"`, apart from `Messages.tsx`: a server component that builds the kinds
   an `Activity` offers calls `writeANote()` like any function. */

/**
 * Where a piece of writing goes. The composer picks the icon and the colour from this;
 * the words stay the application's (`label`), because «Mensaje al colegiado» is not a
 * channel the kit can invent.
 *
 * `note` stays inside. The others leave, and what changes between them is the channel
 * and who is on the other side.
 */
export type MessageChannel = "message" | "note" | "whatsapp" | "mail";

/** A way of writing. */
export type MessageKind = {
  id: string;
  label: string;
  /** It stays inside. Without this the kit assumes it leaves, which is the
   *  answer that errs on the side of asking. */
  internal?: boolean;
  /** The icon and the colour. A note is `note` even when this is absent. */
  channel?: MessageChannel;
  /** Who gets it, in their own words: names for a mail, numbers for WhatsApp.
   *  Shown before sending, never after. */
  recipients?: readonly string[];
  /** One sentence under the box that says where this writing goes. A note already
   *  has one (`activity.internalNote`); this is for a channel the kit does not name. */
  hint?: string;
  placeholder?: string;
  /** The send button's words, when «Send» is not what this channel does. */
  sendLabel?: string;
};

/** The channel a kind is, when it did not say: a note stays, everything else is a message. */
export function channelOf(kind: MessageKind): MessageChannel {
  if (kind.channel !== undefined) return kind.channel;
  return kind.internal === true ? "note" : "message";
}

/**
 * WRITE A NOTE, the way every list has.
 *
 * It is a function and not a constant because its words come from the copy, and a
 * constant would freeze them with whatever there was when the module loaded —that is, the
 * factory ones— even if another is installed afterwards. Without `copy`, the installed ones; a
 * component passes it those of its branch.
 */
export function writeANote(copy: UiCopy = currentCopy()): MessageKind {
  return {
    id: "note",
    label: copy.activity.writeNote,
    internal: true,
    channel: "note",
    placeholder: copy.activity.notePlaceholder,
  };
}
