"use client";

import { FileList } from "@sincpro/web-ui/components/attachments/FileList";
import {
  type AttachmentFile,
  attachmentKind,
} from "@sincpro/web-ui/components/attachments/files";
import { useChat } from "@sincpro/web-ui/components/chat/context";
import {
  EditingScope,
  MessageProvider,
  type MessageVariant,
  useEditing,
  useMessage,
} from "@sincpro/web-ui/components/chat/messageContext";
import {
  type AnyMessage,
  instant,
  messageSide,
  messageStatus,
} from "@sincpro/web-ui/components/chat/model";
import { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
import { MessageReactions } from "@sincpro/web-ui/components/chat/Reactions";
import { previewKind } from "@sincpro/web-ui/components/preview/previewKind";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";
import { Avatar, UserStack } from "@sincpro/web-ui/primitives/value/Person";
import {
  isRichTextEmpty,
  richTextPlain,
} from "@sincpro/web-ui/primitives/value/richTextPlain";
import { AlertCircle, CheckCheck, Lock, Pin } from "lucide-react";
import { type ReactNode, Suspense } from "react";

/* ==================================================================== *
 *  A MESSAGE, IN PARTS — one row the chat and the record's activity share.
 *
 *  Context: the chat's row and the activity's row were two copies of the same
 *  bubble — the header, the quote, the words, the files, the reactions — that
 *  drifted (one grouped runs, the other drew pictures). Now there is one, written
 *  as parts that read the message from context (`useMessage`):
 *
 *      <MessageView.Root>
 *        <MessageView.Avatar />
 *        <MessageView.Content>
 *          <MessageView.Header />
 *          <MessageView.Bubble />          ← quote, words, files (none: no bubble)
 *          <MessageView.Blocks />          ← each block its own card, under the bubble
 *          <MessageView.Status />          ← «No se envió · Reintentar», «Visto»
 *          <MessageView.Reactions />
 *          <MessageView.Thread />          ← «3 respuestas · última hace 2 h»
 *          <MessageView.Actions />         ← the floating bar
 *        </MessageView.Content>
 *      </MessageView.Root>
 *
 *  `MessageView` with no children is exactly that tree. An application that wants
 *  another row (`ChatProvider components={{ Message }}`) writes the parts it
 *  wants, in its order, and adds its own between them.
 *
 *  ── The actions float, and still reach a keyboard and a finger ──────
 *
 *  Reacting, replying, answering in a thread, editing and the ⋯ were a row of
 *  icons under EVERY message — two to four fixed icons per bubble, the loudest
 *  thing in a thread. They float now over the message's corner: shown on hover,
 *  AND while anything inside the message has the focus (Tab reaches them as
 *  before), AND always on a touch screen, where there is no hover (`touch:`),
 *  in the flow under the bubble. The reactions already given stay in sight: they
 *  are content, not actions.
 *
 *  ── Undo, not «are you sure?» ───────────────────────────────────────
 *
 *  Deleting asks nothing. `onDelete` returns how to bring it back, and the notice
 *  offers «Deshacer» (PRINCIPLES §7). A deleted message keeps its place with a
 *  sentence, so the answers that quoted it still make sense.
 * ==================================================================== */

/* DOMPurify rides with the HTML reader. A thread of plain messages must not pay for it; the
   chunk arrives when a message is actually HTML. */
const EditBox = lazyComponent(() =>
  import("@sincpro/web-ui/components/chat/MessageEdit").then((one) => one.EditBox),
);

/* What only some messages carry arrives with the first one that does: the cards, the
   players. A thread of plain words never downloads them. */
const MessageBlocks = lazyComponent(() =>
  import("@sincpro/web-ui/components/chat/BlockCards").then((one) => one.MessageBlocks),
);
const VoiceNote = lazyComponent(() =>
  import("@sincpro/web-ui/components/chat/VoiceNote").then((one) => one.VoiceNote),
);
const VideoClip = lazyComponent(() =>
  import("@sincpro/web-ui/components/chat/VideoClip").then((one) => one.VideoClip),
);

const RichHtml = lazyComponent(() =>
  import("@sincpro/web-ui/primitives/value/RichText").then((one) => one.RichTextValue),
);

function isActive(message: AnyMessage) {
  return messageSide(message) === "active";
}

function Root({ children }: { children: ReactNode }) {
  const { message, first, variant } = useMessage();
  const active = isActive(message);
  const note = message.internal === true;
  return (
    <div
      data-ui="chat.message"
      /* Where the focus returns after an edit — never a tab stop. */
      tabIndex={-1}
      data-side={active ? "active" : "incoming"}
      data-message={note ? "note" : active ? "mine" : "other"}
      data-status={messageStatus(message)}
      className={mergeClasses(
        "group/message flex w-full min-w-0 outline-0",
        variant === "bubble" ? first && "mt-3" : first ? "mt-3" : "mt-1",
        active && "justify-end",
      )}
    >
      <div
        className={mergeClasses(
          "flex w-fit min-w-0 items-start",
          variant === "bubble" ? "max-w-(--container-short) gap-3" : "max-w-5/6 gap-2",
          active && "flex-row-reverse",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function MessageAvatar() {
  const { message, first, variant } = useMessage();
  const width = variant === "bubble" ? "w-7" : "w-6";
  if (!first) return <div className={mergeClasses(width, "shrink-0")} />;
  if (message.internal === true) {
    return (
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-pill bg-warn/15 text-warn">
        <Lock className="size-3.5" aria-hidden />
      </span>
    );
  }
  return (
    <div className={mergeClasses(width, "shrink-0")}>
      <Avatar
        name={message.author}
        src={message.avatar}
        size={variant === "bubble" ? "md" : "sm"}
        decorative
      />
    </div>
  );
}

function Content({ children }: { children: ReactNode }) {
  return <div className="relative flex min-w-0 flex-col gap-1.5">{children}</div>;
}

function Time() {
  const { message, variant } = useMessage();
  const { now } = useChat();
  const copy = useUiCopy();
  const at = new Date(instant(message.at));
  if (variant === "entry") {
    return (
      <span className="text-micro text-muted">
        <DateValue when={at} format="relative" now={now} />
      </span>
    );
  }
  return (
    <time dateTime={at.toISOString()} className="text-micro text-muted">
      {new Intl.DateTimeFormat(copy.locale, { hour: "2-digit", minute: "2-digit" }).format(
        at,
      )}
    </time>
  );
}

function Header() {
  const { message, first } = useMessage();
  const copy = useUiCopy();
  const status = messageStatus(message);
  const edited = message.editedAt !== undefined && message.deleted !== true;
  if (!first && status !== "pending" && !edited) {
    return (
      <span className="sr-only">
        <Time />
      </span>
    );
  }
  return (
    <div
      className={mergeClasses(
        "flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5",
        isActive(message) && "justify-end",
      )}
    >
      {first ? (
        <span className="truncate text-meta font-semibold text-ink">{message.author}</span>
      ) : null}
      <Time />
      {edited ? <span className="text-micro text-muted">({copy.chat.edited})</span> : null}
      {status === "pending" ? (
        <span className="text-micro text-muted">{copy.chat.sending}</span>
      ) : null}
      {message.pinned === true ? (
        <span className="inline-flex items-center gap-0.5 text-micro text-muted">
          <Pin className="size-3" aria-hidden />
          {copy.chat.pinned}
        </span>
      ) : null}
    </div>
  );
}

function Bubble({ children }: { children?: ReactNode }) {
  const { message, variant } = useMessage();
  const copy = useUiCopy();
  const [editing] = useEditing(message.id);
  /* A message that is only its blocks —a template, a meeting, a voice note— has no words to
     wrap: no empty bubble around nothing, and no card framed inside a frame. */
  const words =
    message.format === "html" ? !isRichTextEmpty(message.body) : message.body.trim() !== "";
  const empty =
    children === undefined &&
    message.deleted !== true &&
    !editing &&
    !words &&
    message.reply === undefined &&
    (message.files === undefined || message.files.length === 0);
  if (empty) return null;
  const active = isActive(message);
  const note = message.internal === true;
  const pending = messageStatus(message) === "pending";
  return (
    <div
      data-ui="chat.bubble"
      className={mergeClasses(
        "flex min-w-0 flex-col gap-2 rounded-box px-3 py-2.5",
        note
          ? "bg-warn/10"
          : active
            ? "bg-primary/12"
            : variant === "bubble"
              ? "border border-line bg-surface"
              : "border border-line bg-ground",
        /* Not confirmed yet: a dashed edge, and «Enviando…» in words. Not a faded bubble —
           faded, its grey text (the time, a file's size) fell under 4.5:1. */
        pending && "border border-dashed border-line",
      )}
    >
      {note && variant === "entry" ? (
        <p className="text-micro font-medium text-warn">{copy.activity.internalNote}</p>
      ) : null}
      {children ?? (
        <>
          <Quote />
          <Body />
          <Files />
        </>
      )}
    </div>
  );
}

function Quote() {
  const { message } = useMessage();
  if (message.reply === undefined || message.deleted === true) return null;
  return <MessageQuote reply={message.reply} />;
}

function Body() {
  const { message } = useMessage();
  const copy = useUiCopy();
  const [editing, setEditing] = useEditing(message.id);
  if (message.deleted === true) {
    return <p className="text-meta text-muted italic">{copy.chat.deleted}</p>;
  }
  if (editing) {
    return (
      <Suspense fallback={null}>
        <EditBox message={message} onDone={() => setEditing(false)} />
      </Suspense>
    );
  }
  const rich = message.format === "html";
  if (message.body === "" || (rich && isRichTextEmpty(message.body))) return null;
  if (rich) {
    return (
      <Suspense
        fallback={
          <p className="text-body whitespace-pre-line text-ink">
            {richTextPlain(message.body)}
          </p>
        }
      >
        <div className="min-w-0 text-body text-ink">
          <RichHtml value={message.body} />
        </div>
      </Suspense>
    );
  }
  return <p className="text-body break-words whitespace-pre-wrap text-ink">{message.body}</p>;
}

function Blocks() {
  const { message } = useMessage();
  if (
    message.deleted === true ||
    message.blocks === undefined ||
    message.blocks.length === 0
  ) {
    return null;
  }
  /* Under the bubble, each block its own card — as Slack, Teams and WhatsApp draw them: a
     card inside a bubble was a frame inside a frame, the loudest thing in the thread. */
  return (
    <div
      className={mergeClasses(
        "flex w-full min-w-0 flex-col",
        isActive(message) && "items-end",
      )}
    >
      <Suspense fallback={null}>
        <MessageBlocks message={message} />
      </Suspense>
    </div>
  );
}

/** An image someone sent, large enough to recognise, opening where the card does. */
function Picture({
  file,
  onOpen,
}: {
  file: AttachmentFile;
  onOpen: ((file: AttachmentFile) => void) | undefined;
}) {
  const src = file.thumbnail ?? file.url;
  if (src === undefined) return null;
  const shot = (
    <img src={src} alt="" loading="lazy" className="max-h-48 w-full object-cover" />
  );
  if (onOpen === undefined) {
    return <span className="block overflow-clip rounded-control">{shot}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(file)}
      aria-label={file.name}
      className="block w-full cursor-pointer overflow-clip rounded-control focus-visible:outline-2 focus-visible:outline-primary"
    >
      {shot}
    </button>
  );
}

function Files() {
  const { message } = useMessage();
  const { has, call } = useChat();
  if (message.files === undefined || message.files.length === 0 || message.deleted === true) {
    return null;
  }
  const open = has.onOpenFile
    ? (file: AttachmentFile) => call.onOpenFile(file, message)
    : undefined;
  const pictures: AttachmentFile[] = [];
  const players: { file: AttachmentFile; kind: "audio" | "video" }[] = [];
  for (const file of message.files) {
    const ready = file.status === undefined || file.status === "ready";
    if (!ready || file.url === undefined) continue;
    if (attachmentKind(file.name, file.type) === "image") pictures.push(file);
    else {
      const kind = previewKind(file.name, file.type);
      if (kind === "audio" || kind === "video") players.push({ file, kind });
    }
  }
  return (
    <>
      {pictures.map((file) => (
        <Picture key={file.id} file={file} onOpen={open} />
      ))}
      {players.length === 0 ? null : (
        <Suspense fallback={null}>
          {players.map(({ file, kind }) =>
            kind === "audio" ? (
              <VoiceNote key={file.id} src={file.url!} name={file.name} />
            ) : (
              <VideoClip key={file.id} src={file.url} title={file.name} />
            ),
          )}
        </Suspense>
      )}
      <FileList
        files={message.files}
        onOpen={open}
        onDownload={
          has.onDownloadFile
            ? (file: AttachmentFile) => call.onDownloadFile(file, message)
            : undefined
        }
      />
    </>
  );
}

function Status() {
  const { message } = useMessage();
  const { has, call } = useChat();
  const copy = useUiCopy();
  const status = messageStatus(message);
  if (status === "failed") {
    return (
      <span
        role="alert"
        className={mergeClasses(
          "flex min-w-0 flex-wrap items-center gap-2 text-micro text-bad",
          isActive(message) && "justify-end",
        )}
      >
        <span className="inline-flex items-center gap-1">
          <AlertCircle className="size-3.5" aria-hidden />
          {copy.chat.failed}
        </span>
        {has.onRetry ? (
          <Button role="ghost" size="sm" onClick={() => call.onRetry(message)}>
            {copy.chat.retry}
          </Button>
        ) : null}
      </span>
    );
  }
  if (status === "read" && message.mine === true) {
    return (
      <span
        className={mergeClasses(
          "inline-flex items-center gap-1 text-micro text-muted",
          isActive(message) && "self-end",
        )}
      >
        <CheckCheck className="size-3.5" aria-hidden />
        {copy.chat.read}
      </span>
    );
  }
  return null;
}

function Reactions() {
  const { message } = useMessage();
  const { has, call, emoji } = useChat();
  if (message.deleted === true) return null;
  return (
    <MessageReactions
      className={isActive(message) ? "justify-end" : undefined}
      reactions={message.reactions}
      emoji={emoji}
      add={(message.reactions?.length ?? 0) > 0}
      onReact={has.onReact ? (one) => call.onReact(message, one) : undefined}
    />
  );
}

function Thread() {
  const { message } = useMessage();
  const { has, call, now } = useChat();
  const copy = useUiCopy();
  const thread = message.thread;
  if (thread === undefined || thread.count <= 0) return null;
  const count =
    thread.count === 1
      ? copy.chat.threadOne
      : fillCopy(copy.chat.threadMany, { count: thread.count.toLocaleString(copy.locale) });
  const inside = (
    <>
      {thread.participants === undefined || thread.participants.length === 0 ? null : (
        <UserStack names={thread.participants} size="sm" max={3} />
      )}
      <span className="font-semibold text-primary">{count}</span>
      {thread.lastAt === undefined ? null : (
        <span className="text-muted">
          {fillCopy(copy.chat.threadLast, { when: "" }).trim()}{" "}
          <DateValue when={thread.lastAt} format="relative" now={now} />
        </span>
      )}
      {thread.resolved === true ? <Tag tone="good">{copy.chat.resolved}</Tag> : null}
      {thread.unread !== undefined && thread.unread > 0 ? (
        <Tag tone="info">{fillCopy(copy.chat.unread, { count: thread.unread })}</Tag>
      ) : null}
    </>
  );
  const look = mergeClasses(
    "flex min-w-0 flex-wrap items-center gap-2 self-start rounded-control px-1.5 py-1 text-micro",
    isActive(message) && "self-end",
  );
  if (!has.onOpenThread) {
    return (
      <span data-ui="chat.thread-summary" className={look}>
        {inside}
      </span>
    );
  }
  return (
    <button
      type="button"
      data-ui="chat.thread-summary"
      onClick={() => call.onOpenThread(message)}
      className={mergeClasses(
        look,
        "cursor-pointer hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-primary",
      )}
    >
      {inside}
    </button>
  );
}

/* The floating bar is not seen until the message is hovered or focused, and it brings the
   menu, the emoji picker and the undo notice: it arrives on its own, after the words. */
const LazyActions = lazyComponent(() =>
  import("@sincpro/web-ui/components/chat/MessageActions").then((one) => one.MessageActions),
);

function Actions() {
  return (
    <Suspense fallback={null}>
      <LazyActions />
    </Suspense>
  );
}

/** The whole row, the default way. Children replace the default tree inside the root. */
function DefaultMessage() {
  return (
    <Root>
      <MessageAvatar />
      <Content>
        <Header />
        <Bubble />
        <Blocks />
        <Status />
        <Reactions />
        <Thread />
        <Actions />
      </Content>
    </Root>
  );
}

/**
 * A message, drawn. Without children, the default row; with them, only what is written,
 * inside the root. Needs a message around it — `ChatThread` and `Activity` provide one per
 * row; outside them, `MessageProvider`.
 */
export const MessageView = Object.assign(
  function MessageView({ children }: { children?: ReactNode }) {
    if (children === undefined) return <DefaultMessage />;
    return <Root>{children}</Root>;
  },
  {
    Root,
    Avatar: MessageAvatar,
    Content,
    Header,
    Time,
    Bubble,
    Quote,
    Body,
    Blocks,
    Files,
    Status,
    Reactions,
    Thread,
    Actions,
  },
);

/* The context lives in its own small module (`messageContext`), so a panel that only hands
   messages down —the record's activity— loads this one when it draws the first message. */
export { EditingScope, MessageProvider, type MessageVariant, useMessage };
