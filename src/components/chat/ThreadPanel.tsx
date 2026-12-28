"use client";

import {
  ChatComposer,
  type ComposerAttach,
  type ComposerDraft,
} from "@sincpro/web-ui/components/chat/ChatComposer";
import { ChatThread } from "@sincpro/web-ui/components/chat/ChatThread";
import {
  type ChatConfig,
  ChatScope,
  useChatScope,
} from "@sincpro/web-ui/components/chat/context";
import {
  EditingScope,
  MessageProvider,
} from "@sincpro/web-ui/components/chat/messageContext";
import { MessageView } from "@sincpro/web-ui/components/chat/MessageView";
import {
  type AnyMessage,
  type ChatMessage,
  instant,
  startsRun,
} from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Checkbox } from "@sincpro/web-ui/primitives/field/Checks";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { CheckCircle2, ChevronUp, RotateCcw, X } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";

/* ==================================================================== *
 *  A THREAD — the answers to one message, apart from the conversation.
 *
 *  Context: Slack's threads are what keep a channel readable — a question
 *  that takes twelve answers takes one line in the channel («12 respuestas»)
 *  and the twelve live beside it. The record's activity needs the same and
 *  has no room beside it, so the same panel comes in two looks:
 *
 *      side     a column beside the conversation (`ChatLayout.Side`): its
 *               title, the message it answers on top, the answers in a
 *               `ChatThread` (windowed like any other), the box at the foot.
 *      inline   under the message, in the record's column: no chrome, a rail
 *               on the left that says «these belong to the one above», the
 *               answers in the entry look, the box, and «Ocultar el hilo».
 *
 *  «También enviar a la conversación» is Slack's: an answer that matters to
 *  everybody is posted in both places. The panel says it; whether it goes is
 *  the application's (`onSend`'s third argument).
 *
 *  A thread can be resolved (`resolved`, `onResolve`): the question was
 *  answered. It stays readable and reopens with one press — never deleted.
 * ==================================================================== */

export type ThreadSendOptions = {
  /** «También enviar a la conversación» was ticked. */
  alsoSend: boolean;
};

export type ThreadPanelProps = Omit<ChatConfig, "composerActions"> & {
  /** The message the thread answers. Drawn on top, without a thread of its own. */
  root: AnyMessage;
  /** The answers, oldest first. */
  replies: readonly AnyMessage[];
  /** Post an answer. A promise keeps the box busy until it resolves. */
  onSend?: (
    text: string,
    draft: ComposerDraft,
    options: ThreadSendOptions,
  ) => void | Promise<unknown>;
  /** Close the panel (side) or fold the thread (inline). */
  onClose?: () => void;
  /** `side` — a column beside the conversation. `inline` — under the message, in a column. */
  look?: "side" | "inline";
  /** The question was answered. */
  resolved?: boolean;
  /** Resolve it or reopen it. Present = the button is drawn. */
  onResolve?: (resolved: boolean) => void;
  /** Offer «También enviar a la conversación». On in the side look. */
  alsoSend?: boolean;
  /** Who is writing in the thread right now. */
  typing?: readonly string[];
  /** The panel's title. «Hilo» by default. */
  title?: string;
  /** Files, a voice note, rich text, the box's words — as `ChatComposer`'s. */
  attach?: boolean | ComposerAttach;
  voice?: boolean;
  rich?: boolean;
  placeholder?: string;
  /** Earlier answers exist: as `ChatThread`'s. */
  onLoadOlder?: () => void;
  loadingOlder?: boolean;
  /** The box drawn the application's way (`ChatComposer.*` parts); the default otherwise. */
  composer?: ReactNode;
};

function asChat(message: AnyMessage): ChatMessage {
  return message.at instanceof Date
    ? (message as ChatMessage)
    : { ...message, at: new Date(instant(message.at)) };
}

/** The answers to one message, apart from the conversation it belongs to, with the box to
 *  answer in. */
export function ThreadPanel({
  root,
  replies,
  onSend,
  onClose,
  look = "side",
  resolved = false,
  onResolve,
  alsoSend: offerAlso,
  typing,
  title,
  attach,
  voice,
  rich,
  placeholder,
  onLoadOlder,
  loadingOlder,
  composer,
  ...config
}: ThreadPanelProps) {
  const copy = useUiCopy();
  /* An answer has no thread of its own: one level, as everyone who has threads does. */
  const scope = useChatScope({
    ...config,
    without: [...(config.without ?? []), "onOpenThread"],
  });
  const [also, setAlso] = useState(false);
  const offered = offerAlso ?? look === "side";
  const count = replies.length;
  const counted =
    count === 1 ? copy.chat.threadOne : fillCopy(copy.chat.threadMany, { count });

  /* The message on top, with its summary taken off: the panel IS its thread. */
  const top = useMemo(() => asChat({ ...root, thread: undefined }), [root]);
  const answers = useMemo(() => replies.map(asChat), [replies]);

  const send =
    onSend === undefined
      ? undefined
      : (text: string, draft: ComposerDraft) => {
          /* Handed back as it came: a plain answer clears the box at once, a promise keeps it
             busy — wrapping it in `async` would make every send a wait. */
          const result = onSend(text, draft, { alsoSend: also });
          if (also) setAlso(false);
          return result;
        };

  const box =
    composer ??
    (send === undefined ? null : (
      <ChatComposer
        onSend={send}
        look={look === "side" ? "chat" : "panel"}
        attach={attach}
        voice={voice}
        rich={rich}
        placeholder={placeholder}
        label={copy.chat.replyInThread}
        footer={
          offered ? (
            <Checkbox checked={also} onChange={setAlso} label={copy.chat.alsoSend} />
          ) : undefined
        }
      />
    ));

  const resolveButton =
    onResolve === undefined ? null : (
      <Button
        role="ghost"
        size="sm"
        icon={resolved ? RotateCcw : CheckCircle2}
        onClick={() => onResolve(!resolved)}
      >
        {resolved ? copy.chat.reopen : copy.chat.resolve}
      </Button>
    );

  if (look === "inline") {
    return (
      <ChatScope value={scope}>
        <EditingScope>
          <section
            data-ui="chat.thread"
            data-look="inline"
            aria-label={title ?? copy.chat.threadTitle}
            className="flex min-w-0 flex-col gap-2 border-l-2 border-line pl-3"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-micro font-medium text-muted">{counted}</span>
              {resolved ? <Tag tone="good">{copy.chat.resolved}</Tag> : null}
              <span className="ml-auto flex items-center gap-1">
                {resolveButton}
                {onClose === undefined ? null : (
                  <IconButton
                    icon={ChevronUp}
                    label={copy.chat.hideThread}
                    onClick={onClose}
                  />
                )}
              </span>
            </div>
            <ol className="flex min-w-0 flex-col">
              {answers.map((message, index) => (
                <li key={message.id} className="min-w-0">
                  <MessageProvider
                    value={{ message, first: startsRun(answers, index), variant: "entry" }}
                  >
                    <MessageView />
                  </MessageProvider>
                </li>
              ))}
            </ol>
            {box}
          </section>
        </EditingScope>
      </ChatScope>
    );
  }

  return (
    <ChatScope value={scope}>
      <section
        data-ui="chat.thread"
        data-look="side"
        aria-label={title ?? copy.chat.threadTitle}
        className="flex h-full min-h-0 min-w-0 flex-col bg-surface"
      >
        <header className="flex min-w-0 items-center gap-2 border-b border-line py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-col">
            <h2 className="truncate text-meta font-semibold text-ink">
              {title ?? copy.chat.threadTitle}
            </h2>
            <span className="truncate text-micro text-muted">{counted}</span>
          </div>
          {resolved ? <Tag tone="good">{copy.chat.resolved}</Tag> : null}
          <span className="ml-auto flex shrink-0 items-center gap-1">
            {resolveButton}
            {onClose === undefined ? null : (
              <IconButton icon={X} label={copy.chat.closeThread} onClick={onClose} />
            )}
          </span>
        </header>
        {/* The question, then the answers: one log, so the question scrolls away with them
            the way it does in every thread, and the window keeps a long one light. */}
        <ChatThread
          messages={[top, ...answers]}
          label={title ?? copy.chat.threadTitle}
          typing={typing}
          onLoadOlder={onLoadOlder}
          loadingOlder={loadingOlder}
        />
        <div className={mergeClasses("border-t border-line p-3", box === null && "hidden")}>
          {box}
        </div>
      </section>
    </ChatScope>
  );
}
