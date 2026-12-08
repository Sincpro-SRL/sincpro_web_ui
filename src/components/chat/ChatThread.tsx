"use client";

import { FileList } from "@sincpro/web-ui/components/attachments/FileList";
import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
import {
  type ChatMessage,
  dayLabel,
  groupByDay,
  messageSide,
  startsRun,
} from "@sincpro/web-ui/components/chat/model";
import { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
import { MessageReactions } from "@sincpro/web-ui/components/chat/Reactions";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { cn } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { Avatar } from "@sincpro/web-ui/primitives/value/Person";
import { RichTextValue } from "@sincpro/web-ui/primitives/value/RichText";
import { isRichTextEmpty } from "@sincpro/web-ui/primitives/value/richTextPlain";
import { Reply } from "lucide-react";
import { type ReactNode, type UIEvent, useLayoutEffect, useRef, useState } from "react";

/* ==================================================================== *
 *  THE THREAD — a conversation read from the first message to the last.
 *
 *  Context: the chat of a CRM or a help desk is a dialogue. The newest message
 *  sits at the bottom, the older ones above, and the reading starts where it
 *  ended. Someone else's bubble sits on the leading edge; the person who is
 *  chatting — the active side — sits on the trailing edge, the right when the
 *  page is read left to right. A run of one person on one side shares one face
 *  and one name. The thread OPENS at the bottom, STAYS there while new messages
 *  arrive IF the person is already there, and does not drag them down when they
 *  are reading something above.
 *
 *  ── Reading up is never interrupted ─────────────────────────────────
 *
 *  Scrolled up, a new message does not move the view; a button «Ir al último
 *  mensaje» brings them back. Scrolled to the bottom, the thread follows.
 *
 *  ── Older messages are asked for, not poured in ─────────────────────
 *
 *  `onLoadOlder` draws a button at the top. The application fetches the
 *  earlier page and prepends it; the thread keeps the reading where it was by
 *  the application's own paging, not by a scroll guess here.
 *
 *  ── Days and runs ───────────────────────────────────────────────────
 *
 *  A separator names each day («Hoy», «Ayer», the date written out). Messages
 *  from the same author in a row, within a few minutes, share one name: the
 *  eye reads the run as one voice. A rich message is drawn sanitized; a reply
 *  is a quote; reactions sit under the words.
 * ==================================================================== */

/** How close to the bottom still counts as «at the bottom», in pixels. */
const AT_BOTTOM = 48;

export type ChatThreadProps = {
  messages: readonly ChatMessage[];
  /** Present = the top draws «Cargar mensajes anteriores». */
  onLoadOlder?: () => void;
  /** The application is fetching the earlier page right now. */
  loadingOlder?: boolean;
  /** The accessible name of the log. «Conversación» by default. */
  label?: string;
  /** The «now» the day names are relative to. */
  now?: Date;
  /** Open a file a message carries. Present = its name is a button; WHERE it opens — a
   *  peek, a `FilePreview` — is the application's. */
  onOpenFile?: (file: AttachmentFile, message: ChatMessage) => void;
  /** Download a file a message carries by code (a token, a signed URL). Without it, a file
   *  with a `url` downloads by link. Busy while the promise runs; a rejection is said. */
  onDownloadFile?: (file: AttachmentFile, message: ChatMessage) => void | Promise<unknown>;
  /** Add this emoji to the message, or take it back. Absent = the reactions are read. */
  onReact?: (message: ChatMessage, emoji: string) => void;
  /** The characters the reaction button offers. The short list, unless the application has its own. */
  emoji?: readonly string[];
  /** Start an answer to this message. The application keeps the quote and hands it to the composer. */
  onReply?: (message: ChatMessage) => void;
  /** More actions on a message, beside reply — the application's own, one per message. */
  actions?: (message: ChatMessage) => ReactNode;
};

export function ChatThread({
  messages,
  onLoadOlder,
  loadingOlder = false,
  label,
  now,
  onOpenFile,
  onDownloadFile,
  onReact,
  emoji,
  onReply,
  actions,
}: ChatThreadProps) {
  const copy = useUiCopy();
  const scroller = useRef<HTMLDivElement>(null);
  /* A ref, not state: the scroll handler writes it on every frame and nothing
     draws from it, so it must not cause a render. */
  const pinned = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const clock = now ?? new Date();

  /* Runs after the messages change and before the paint: the thread moves to the
     newest message in the same frame, so nobody sees it open at the top. */
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el === null || !pinned.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinned.current = distance < AT_BOTTOM;
    setShowJump(!pinned.current);
  }

  function toLatest() {
    const el = scroller.current;
    if (el === null) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    pinned.current = true;
    setShowJump(false);
  }

  const groups = groupByDay(messages);
  const words = { today: copy.chat.today, yesterday: copy.chat.yesterday };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        role="log"
        /* A scrollable region is reachable by keyboard (axe): the arrows scroll it. */
        tabIndex={0}
        aria-label={label ?? copy.chat.thread}
        aria-live="polite"
        onScroll={onScroll}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-5 py-5"
      >
        {onLoadOlder === undefined ? null : (
          <div className="flex justify-center pb-3">
            <Button role="ghost" size="sm" disabled={loadingOlder} onClick={onLoadOlder}>
              {loadingOlder ? copy.chat.loadingOlder : copy.chat.loadOlder}
            </Button>
          </div>
        )}
        {messages.length === 0 ? <Empty sentence={copy.chat.empty} /> : null}
        {groups.map((group) => (
          <section key={group.key} className="flex flex-col gap-1">
            <div className="my-4 flex justify-center">
              <span className="rounded-control border border-line bg-surface px-3 py-1 text-micro font-medium text-muted">
                {dayLabel(group.day, clock, words, copy.locale)}
              </span>
            </div>
            {group.messages.map((message, index) => (
              <MessageRow
                key={message.id}
                message={message}
                first={startsRun(group.messages, index)}
                locale={copy.locale}
                onOpenFile={onOpenFile}
                onDownloadFile={onDownloadFile}
                onReact={onReact}
                emoji={emoji}
                onReply={onReply}
                actions={actions}
              />
            ))}
          </section>
        ))}
      </div>
      {showJump ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <div className="pointer-events-auto">
            <Button role="secondary" size="sm" onClick={toLatest}>
              {copy.chat.jumpLatest}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MessageRow({
  message,
  first,
  locale,
  onOpenFile,
  onDownloadFile,
  onReact,
  emoji,
  onReply,
  actions,
}: {
  message: ChatMessage;
  /** The first of a run: its face and its name are drawn. The rest of the run aligns under them. */
  first: boolean;
  locale: string;
} & Pick<
  ChatThreadProps,
  "onOpenFile" | "onDownloadFile" | "onReact" | "emoji" | "onReply" | "actions"
>) {
  const copy = useUiCopy();
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(
    message.at,
  );
  const rich = message.format === "html";
  const words =
    message.body === "" || (rich && isRichTextEmpty(message.body)) ? null : message.body;
  /* `active` is the person chatting: the trailing edge. The bubble carries the ground,
     so the row itself stays clear — a full-width wash read as a stripe. */
  const active = messageSide(message) === "active";
  const pending = message.pending === true;
  return (
    <div
      data-side={active ? "active" : "incoming"}
      className={cn("flex w-full min-w-0", first && "mt-3", active && "justify-end")}
    >
      <div
        className={cn(
          "flex w-fit max-w-(--container-short) min-w-0 items-start gap-3",
          active && "flex-row-reverse",
        )}
      >
        <div className="w-7 shrink-0">
          {first ? <Avatar name={message.author} size="md" decorative /> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {first || pending ? (
            <header
              className={cn(
                "flex min-w-0 flex-wrap items-baseline gap-x-2",
                active && "justify-end",
              )}
            >
              {first ? (
                <span className="truncate text-meta font-semibold text-ink">
                  {message.author}
                </span>
              ) : null}
              <time dateTime={message.at.toISOString()} className="text-micro text-muted">
                {time}
              </time>
              {pending ? (
                <span className="text-micro text-muted">{copy.chat.sending}</span>
              ) : null}
            </header>
          ) : (
            <time dateTime={message.at.toISOString()} className="sr-only">
              {time}
            </time>
          )}
          <div
            className={cn(
              "flex min-w-0 flex-col gap-2 rounded-box px-3 py-2.5",
              active ? "bg-primary/12" : "border border-line bg-surface",
              /* Not confirmed yet: a dashed edge, and «Enviando…» in words. Not a faded
                 bubble — faded, its grey text (the time, a file's size) fell under 4.5:1. */
              pending && "border border-dashed border-line",
            )}
          >
            {message.reply === undefined ? null : <MessageQuote reply={message.reply} />}
            {words === null ? null : rich ? (
              <div className="min-w-0 text-body text-ink">
                <RichTextValue value={words} />
              </div>
            ) : (
              <p className="text-body break-words whitespace-pre-wrap text-ink">{words}</p>
            )}
            {message.files === undefined ? null : (
              <FileList
                files={message.files}
                onOpen={
                  onOpenFile === undefined
                    ? undefined
                    : (file: AttachmentFile) => onOpenFile(file, message)
                }
                onDownload={
                  onDownloadFile === undefined
                    ? undefined
                    : (file: AttachmentFile) => onDownloadFile(file, message)
                }
              />
            )}
          </div>
          <MessageReactions
            className={active ? "justify-end" : undefined}
            reactions={message.reactions}
            emoji={emoji}
            onReact={onReact === undefined ? undefined : (one) => onReact(message, one)}
          >
            {onReply === undefined ? null : (
              <IconButton
                icon={Reply}
                label={copy.chat.reply}
                onClick={() => onReply(message)}
              />
            )}
            {actions?.(message)}
          </MessageReactions>
        </div>
      </div>
    </div>
  );
}
