"use client";

import {
  channelOf,
  type MessageChannel,
  type MessageKind,
  writeANote,
} from "@sincpro/web-ui/components/activity/messageKind";
import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
import { appendEmoji } from "@sincpro/web-ui/components/chat/emoji";
import { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
import type {
  ChatReaction,
  ChatReply,
  ChatSide,
} from "@sincpro/web-ui/components/chat/model";
import { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { cn } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { TextArea } from "@sincpro/web-ui/primitives/field/Field";
import { RichTextInput } from "@sincpro/web-ui/primitives/field/RichTextInput";
import { isRichTextEmpty } from "@sincpro/web-ui/primitives/value/richTextPlain";
import {
  Lock,
  type LucideIcon,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  Users,
  X,
} from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";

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
 * worth keeping: one stays inside, the other leaves. Hiding the box until a
 * kind is picked made the kind look like the action — people stared at
 * «Mensaje al colegiado» and never found where to write. The box is open.
 * The kind is how this text will leave, chosen as a chip in a track: the
 * chosen one lifts and a note washes the whole box warm. A coloured bar down
 * one edge read as a broken border, not as a destination.
 *
 * ── And who receives it, before you send it ─────────────────────────
 *
 * A message that leaves goes to somebody, and «somebody» has to be readable
 * without pressing send to find out. `recipients` is drawn next to the box for
 * the kinds that leave, and never for an internal note — whose whole definition
 * is that it reaches nobody outside. `hint` is the same sentence when the
 * application has its own words for it («Lo lee el colegiado»).
 */

export type Message = {
  id: string;
  author: string;
  at: Date | string | number;
  body: string;
  /** An internal note: it stays inside. Drawn differently on purpose. */
  internal?: boolean;
  /**
   * The viewer wrote it. The bubble sits on the active side — the right, when the page
   * is read left to right. Absent = somebody else, on the incoming side.
   */
  mine?: boolean;
  /** Which edge the bubble sits on. Absent: `mine` is active, and the rest are incoming. */
  side?: ChatSide;
  /**
   * `html` = `body` is rich text, drawn through `RichTextValue` (sanitized). Plain by
   * default: a body is text, and text that happens to contain `<` stays text.
   */
  format?: "plain" | "html";
  /** What this message answers, drawn as a quote above the words. */
  reply?: ChatReply;
  /** What people added under the words. The application owns the counts. */
  reactions?: readonly ChatReaction[];
  /** What it carries — the receipt, the signed contract —, drawn under the text as cards
   *  (`FileList`). A message may be only its files: then `body` is empty. */
  files?: readonly AttachmentFile[];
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
  onSend: (body: string, kind: MessageKind) => void | Promise<unknown>;
  sending?: boolean;
  /** The box may be empty. A file alone is a message; the application knows one is attached. */
  allowEmpty?: boolean;
  /** Under the box, for whatever the application attaches — «Adjuntar» and the files chosen. */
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
};

/* One icon per channel, beside the words — never instead of them. A note's icon is the
   lock, the same mark the timeline uses for a note that does not leave. */
const CHANNEL_ICON: Record<MessageChannel, LucideIcon> = {
  message: MessageSquare,
  note: Lock,
  whatsapp: MessageCircle,
  mail: Mail,
};

/* The icon carries the channel's colour; the words stay. A note is the one that has to be
   unmistakable, so the whole box takes the warm ground — never a bar down one edge. */
const CHANNEL_MARK: Record<MessageChannel, string> = {
  message: "text-primary",
  note: "text-warn",
  whatsapp: "text-good",
  mail: "text-info",
};

/* One track, every way of writing in it. The chosen chip is a raised surface; the rest
   sit in the track, so a choice looks chosen and the others still look pressable. */
const CHIP =
  "inline-flex min-h-(--size-control-sm) min-w-0 cursor-pointer items-center gap-1.5 rounded-control px-3 text-meta transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-primary";

export function MessageComposer({
  kinds,
  onSend,
  sending = false,
  allowEmpty = false,
  footer,
  rich = false,
  replying,
  onCancelReply,
  emoji,
}: MessageComposerProps) {
  const copy = useUiCopy();
  /* The default way is built in here and not in the signature: a parameter
     default is evaluated on every render, yes, but written as a module
     constant it would freeze the factory words. */
  const ways = kinds ?? [writeANote(copy)];
  const [kindId, setKindId] = useState(ways[0]?.id);
  const writing = ways.find((kind) => kind.id === kindId) ?? ways[0];
  const [body, setBody] = useState("");
  const [insert, setInsert] = useState<string | undefined>(undefined);
  /* A second Enter before the render sees `sending` would send twice. The lock closes
     that gap; `sending` is what the application already knows. */
  const lock = useRef(false);
  const empty = rich ? isRichTextEmpty(body) : body.trim() === "";
  const filled = !empty || allowEmpty;
  const ready = filled && !sending;

  if (writing === undefined) return null;
  const channel = channelOf(writing);
  const ChannelIcon = CHANNEL_ICON[channel];

  async function send() {
    if (!ready || lock.current) return;
    lock.current = true;
    try {
      await onSend(rich ? body : body.trim(), writing!);
      setBody("");
    } catch {
      /* It failed: the words stay, so they can be sent again. */
    } finally {
      lock.current = false;
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (rich) return;
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    /* Enter on the send button is that button's own click. Only the box sends from here,
       and Shift+Enter keeps the new line. */
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    void send();
  }

  const leaves = writing.internal !== true;
  const who =
    !leaves || writing.recipients === undefined
      ? null
      : writing.recipients.length === 0
        ? copy.activity.noRecipients
        : writing.recipients.join(" · ");
  const hint = writing.internal === true ? copy.activity.internalNote : writing.hint;

  return (
    <div
      data-ui="activity.composer"
      data-channel={channel}
      onKeyDown={onKeyDown}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-box p-3",
        channel === "note" && "bg-warn/10",
      )}
    >
      {ways.length < 2 ? (
        <p className="flex min-w-0 items-center gap-1.5 px-1.5 text-meta font-medium text-ink">
          <ChannelIcon
            className={cn("size-3.5 shrink-0", CHANNEL_MARK[channel])}
            aria-hidden
          />
          {writing.label}
        </p>
      ) : (
        /* They wrap: the column is 22rem, and «Mensaje al colegiado» already fills a row.
           The gold stays the record's one action; a chosen channel is a lifted chip. */
        <div
          role="group"
          aria-label={copy.activity.channel}
          className="flex min-w-0 flex-wrap gap-1.5 rounded-control bg-ink/6 p-1.5"
        >
          {ways.map((kind) => {
            const selected = kind.id === writing.id;
            const kindChannel = channelOf(kind);
            const Icon = CHANNEL_ICON[kindChannel];
            return (
              <button
                key={kind.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setKindId(kind.id)}
                className={cn(
                  CHIP,
                  selected
                    ? "bg-surface font-semibold text-ink shadow-raised"
                    : "text-muted hover:bg-surface hover:text-ink",
                )}
              >
                <Icon
                  className={cn("size-3.5 shrink-0", CHANNEL_MARK[kindChannel])}
                  aria-hidden
                />
                {kind.label}
              </button>
            );
          })}
        </div>
      )}

      {replying === undefined ? null : (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <MessageQuote reply={replying} />
          </div>
          {onCancelReply === undefined ? null : (
            <IconButton icon={X} label={copy.chat.cancelReply} onClick={onCancelReply} />
          )}
        </div>
      )}

      {hint === undefined && who === null ? null : (
        <p className="flex min-w-0 items-start gap-1.5 text-micro text-muted">
          {writing.internal === true ? (
            <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          ) : (
            <Users className="mt-px size-3.5 shrink-0" aria-hidden />
          )}
          <span className="min-w-0">
            {hint === undefined ? null : <span className="text-ink">{hint}</span>}
            {hint !== undefined && who !== null ? <span aria-hidden> · </span> : null}
            {who === null ? null : <span title={copy.activity.recipients}>{who}</span>}
          </span>
        </p>
      )}

      {rich ? (
        <RichTextInput
          value={body}
          onChange={setBody}
          toolbar="basic"
          disabled={sending}
          aria-label={writing.label}
          placeholder={writing.placeholder ?? copy.activity.messagePlaceholder}
          onEnter={() => void send()}
          insert={insert}
          onInserted={() => setInsert(undefined)}
        />
      ) : (
        <TextArea
          value={body}
          onChange={setBody}
          placeholder={writing.placeholder ?? copy.activity.messagePlaceholder}
          aria-label={writing.label}
          rows={3}
          disabled={sending}
        />
      )}

      <div className="flex min-w-0 flex-wrap items-center gap-2 pt-0.5">
        <EmojiPicker
          disabled={sending}
          emoji={emoji}
          onPick={(one) => {
            if (rich) {
              setInsert(one);
              return;
            }
            setBody((current) => appendEmoji(current, one));
          }}
        />
        {footer === undefined ? null : <div className="min-w-0">{footer}</div>}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {empty ? null : (
            <Button role="ghost" size="sm" destructive onClick={() => setBody("")}>
              {copy.activity.discard}
            </Button>
          )}
          {/* Secondary: the panel sits beside the record, and the record's rail already
              holds the screen's one gold action (PRINCIPLES §2). */}
          <Button
            role="secondary"
            size="sm"
            icon={channel === "note" ? Lock : Send}
            busy={sending}
            disabled={!filled}
            onClick={() => void send()}
          >
            {writing.sendLabel ??
              (channel === "note" ? copy.activity.logNote : copy.activity.send)}
          </Button>
        </div>
      </div>
    </div>
  );
}
