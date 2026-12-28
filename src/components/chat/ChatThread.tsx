"use client";

import {
  type ChatConfig,
  ChatScope,
  useChat,
  useChatScope,
} from "@sincpro/web-ui/components/chat/context";
import {
  EditingScope,
  MessageProvider,
} from "@sincpro/web-ui/components/chat/messageContext";
import { MessageView } from "@sincpro/web-ui/components/chat/MessageView";
import {
  type AnyMessage,
  CHAT_WINDOW_FROM,
  type ChatMessage,
  dayLabel,
  firstUnread,
  groupByDay,
  startsRun,
} from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  memo,
  type ReactNode,
  type UIEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  THE THREAD — a conversation read from the first message to the last.
 *
 *  Context: the chat of a CRM or a help desk is a dialogue. The newest message
 *  sits at the bottom, the older ones above, and the reading starts where it
 *  ended — or at «Nuevos», the first message the person has not read. Someone
 *  else's bubble sits on the leading edge; the person who is chatting sits on
 *  the trailing edge. A run of one person shares one face and one name.
 *
 *  ── Reading up is never interrupted ─────────────────────────────────
 *
 *  At the bottom, the thread follows what arrives — a picture that loads late
 *  included. Scrolled up, it does not move; «3 nuevos · Ir al último» brings the
 *  person back. What the person sends themself always takes them down.
 *
 *  ── Older messages keep the reading where it was ────────────────────
 *
 *  `onLoadOlder` draws «Cargar mensajes anteriores» at the top and is also asked
 *  for when the person scrolls near the top. When the earlier page is prepended,
 *  the thread grows ABOVE the reading: it moves by exactly what was added, so
 *  the line being read stays under the eye.
 *
 *  ── A long thread draws only what is in view ────────────────────────
 *
 *  A support conversation reaches thousands of messages, each with its avatar,
 *  its rich text, its reactions and its floating bar. From `windowFrom` rows the
 *  thread draws the rows in view and a few around (`@tanstack/react-virtual`, as
 *  the tables do), measuring each one as it is drawn — a message is as tall as
 *  its words. Under that, everything is drawn: the browser's find and a row that
 *  is always there are worth more than the milliseconds a short chat would save.
 *  Each row is memoized by its message, and the callbacks reach the rows through
 *  a stable caller (`ChatProvider`), so typing in the composer does not redraw
 *  the thread.
 * ==================================================================== */

/** How close to the bottom still counts as «at the bottom», in pixels. */
const AT_BOTTOM = 48;
/** How close to the top asks for the earlier page. */
const NEAR_TOP = 160;
const ESTIMATE_MESSAGE = 72;
const ESTIMATE_RULE = 48;
const OVERSCAN = 8;

export type ChatThreadProps = Omit<ChatConfig<ChatMessage>, "composerActions"> & {
  messages: readonly ChatMessage[];
  /** Present = there are earlier messages: the top draws «Cargar mensajes anteriores», and
   *  scrolling near the top asks for them. */
  onLoadOlder?: () => void;
  /** The application is fetching the earlier page right now. */
  loadingOlder?: boolean;
  /** Ask for the earlier page when the person scrolls near the top. On by default. */
  autoLoadOlder?: boolean;
  /** The accessible name of the log. «Conversación» by default. */
  label?: string;
  /** The first message the viewer has not read: the rule «Nuevos» goes before it, and the
   *  thread opens there instead of at the bottom. */
  unreadFrom?: string;
  /** Or the instant the viewer last read: the first later message of somebody else. */
  lastReadAt?: Date | string | number;
  /** Who is writing right now. Said under the thread, without moving it. */
  typing?: readonly string[];
  /** From how many rows to draw only those in view. `Infinity` never. */
  windowFrom?: number;
  /** More actions on a message, written in its floating bar. Prefer `messageActions`. */
  actions?: (message: ChatMessage) => ReactNode;
};

type Row =
  | { kind: "day"; key: string; label: string }
  | { kind: "unread"; key: string }
  | { kind: "message"; key: string; message: ChatMessage; first: boolean };

/** A conversation read from its first message to the last, which stays in sight as new ones
 *  come. */
export function ChatThread({
  messages,
  onLoadOlder,
  loadingOlder = false,
  autoLoadOlder = true,
  label,
  unreadFrom,
  lastReadAt,
  typing,
  windowFrom = CHAT_WINDOW_FROM,
  actions,
  ...config
}: ChatThreadProps) {
  /* The thread's messages are `ChatMessage`s, and so is what its answers receive: the
     scope's looser type is only how the pieces call them. */
  const scope = useChatScope(config as ChatConfig);
  return (
    <ChatScope value={scope}>
      <EditingScope>
        <ThreadBody
          messages={messages}
          onLoadOlder={onLoadOlder}
          loadingOlder={loadingOlder}
          autoLoadOlder={autoLoadOlder}
          label={label}
          unreadFrom={unreadFrom}
          lastReadAt={lastReadAt}
          typing={typing}
          windowFrom={windowFrom}
          actions={actions}
        />
      </EditingScope>
    </ChatScope>
  );
}

function ThreadBody({
  messages,
  onLoadOlder,
  loadingOlder,
  autoLoadOlder,
  label,
  unreadFrom,
  lastReadAt,
  typing,
  windowFrom,
  actions,
}: Omit<ChatThreadProps, keyof ChatConfig> & {
  loadingOlder: boolean;
  autoLoadOlder: boolean;
  windowFrom: number;
}) {
  const copy = useUiCopy();
  const { now } = useChat();
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /* A ref, not state: the scroll handler writes it on every frame and nothing draws from it. */
  const pinned = useRef(true);
  const asked = useRef(false);
  const opened = useRef(false);
  const [showJump, setShowJump] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const [margin, setMargin] = useState(0);

  const nowTime = (now ?? new Date()).getTime();
  const unreadId = firstUnread(
    [...messages].sort((one, other) => one.at.getTime() - other.at.getTime()),
    { unreadFrom, lastReadAt },
  );
  const rows = useMemo(() => {
    const clock = new Date(nowTime);
    const words = { today: copy.chat.today, yesterday: copy.chat.yesterday };
    const out: Row[] = [];
    for (const group of groupByDay(messages)) {
      out.push({
        kind: "day",
        key: `d-${group.key}`,
        label: dayLabel(group.day, clock, words, copy.locale),
      });
      group.messages.forEach((message, index) => {
        if (message.id === unreadId) out.push({ kind: "unread", key: "unread" });
        out.push({
          kind: "message",
          key: `m-${message.id}`,
          message,
          first: startsRun(group.messages, index) || message.id === unreadId,
        });
      });
    }
    return out;
    /* The day names change with the day, not with every tick of `now`. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, unreadId, Math.floor(nowTime / 3_600_000), copy]);

  const windowed = rows.length >= windowFrom;
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: rows.length,
    enabled: windowed,
    getScrollElement: () => scroller.current,
    estimateSize: (index) =>
      rows[index]?.kind === "message" ? ESTIMATE_MESSAGE : ESTIMATE_RULE,
    overscan: OVERSCAN,
    scrollMargin: margin,
    getItemKey: (index) => rows[index]?.key ?? String(index),
    /* React 19: a synchronous re-render from inside the scroll and resize handlers re-enters a
       render already in progress («Should not already be working») and drops the updates
       after it — an edit, a retry. The rows follow one frame later instead. */
    useFlushSync: false,
  });

  const memory = useRef({
    first: messages[0]?.id,
    last: messages[messages.length - 1]?.id,
    count: messages.length,
    height: 0,
    top: 0,
  });

  function toBottom() {
    const element = scroller.current;
    if (element === null) return;
    element.scrollTop = element.scrollHeight;
    pinned.current = true;
    setShowJump(false);
    setUnseen(0);
  }

  /* Where the rows start inside the scroller: the virtual rows count from there. No
     dependency list on purpose: it measures the layout, and sets only on a real change. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const at = content.current?.offsetTop ?? 0;
    if (Math.abs(at - margin) > 1) setMargin(at);
  });

  /* After the messages change and before the paint: the thread opens at the bottom (or at
     «Nuevos»), keeps the reading when older ones are prepended, follows when new ones come. */
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    const before = memory.current;
    const first = messages[0]?.id;
    const last = messages[messages.length - 1]?.id;
    /* Another conversation in the same thread —none of the messages it showed is here— or
       nothing yet (still loading): it opens again, as if mounted, when messages arrive —
       at «Nuevos», with no count of «new» carried over and older pages asked for again. */
    const another =
      before.count > 0 &&
      messages.length > 0 &&
      !messages.some((message) => message.id === before.first || message.id === before.last);
    if (messages.length === 0 || another) {
      opened.current = false;
      asked.current = false;
      pinned.current = true;
      setUnseen(0);
      setShowJump(false);
    }
    if (messages.length === 0) {
      /* Nothing to open at yet. */
    } else if (!opened.current) {
      opened.current = true;
      const rule = rows.findIndex((row) => row.kind === "unread");
      if (rule === -1) toBottom();
      else {
        pinned.current = false;
        if (windowed) virtualizer.scrollToIndex(rule, { align: "start" });
        else
          element.querySelector<HTMLElement>("[data-row='unread']")?.scrollIntoView({
            block: "start",
          });
      }
    } else if (
      first !== before.first &&
      before.first !== undefined &&
      messages.some((message) => message.id === before.first)
    ) {
      /* The earlier page arrived above: move by exactly what grew. */
      element.scrollTop = before.top + (element.scrollHeight - before.height);
      asked.current = false;
    } else if (last !== before.last) {
      const newest = messages[messages.length - 1];
      if (pinned.current || newest?.mine === true) toBottom();
      else {
        const added = Math.max(1, messages.length - before.count);
        setUnseen((now) => now + added);
        setShowJump(true);
      }
    }
    memory.current = {
      first,
      last,
      count: messages.length,
      height: element.scrollHeight,
      top: element.scrollTop,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the messages are the trigger
  }, [messages]);

  /* A picture that loads, a rich text that arrives, a row measured: at the bottom, stay. */
  useLayoutEffect(() => {
    const box = content.current;
    if (box === null || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => {
      const element = scroller.current;
      if (element !== null && pinned.current) element.scrollTop = element.scrollHeight;
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [windowed]);

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const element = event.currentTarget;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    pinned.current = distance < AT_BOTTOM;
    memory.current.height = element.scrollHeight;
    memory.current.top = element.scrollTop;
    if (pinned.current) {
      setShowJump(false);
      setUnseen(0);
    } else setShowJump(true);
    if (
      autoLoadOlder &&
      onLoadOlder !== undefined &&
      !loadingOlder &&
      !asked.current &&
      element.scrollTop < NEAR_TOP &&
      element.scrollHeight > element.clientHeight
    ) {
      asked.current = true;
      onLoadOlder();
    }
  }

  const typingWords =
    typing === undefined || typing.length === 0
      ? ""
      : typing.length === 1
        ? fillCopy(copy.chat.typingOne, { name: typing[0]! })
        : typing.length === 2
          ? fillCopy(copy.chat.typingTwo, { first: typing[0]!, second: typing[1]! })
          : copy.chat.typingMany;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        role="log"
        /* A scrollable region is reachable by keyboard (axe): the arrows scroll it. */
        tabIndex={0}
        aria-label={label ?? copy.chat.thread}
        aria-live="polite"
        aria-busy={loadingOlder}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5"
      >
        {onLoadOlder === undefined ? null : (
          <div className="flex justify-center pb-3">
            <Button
              role="ghost"
              size="sm"
              disabled={loadingOlder}
              onClick={() => {
                asked.current = true;
                onLoadOlder();
              }}
            >
              {loadingOlder ? copy.chat.loadingOlder : copy.chat.loadOlder}
            </Button>
          </div>
        )}
        {messages.length === 0 ? <Empty sentence={copy.chat.empty} /> : null}
        {windowed ? (
          <div
            ref={content}
            data-windowed=""
            className="relative w-full shrink-0"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${String(item.start - margin)}px)` }}
              >
                <RowView row={rows[item.index]!} actions={actions} />
              </div>
            ))}
          </div>
        ) : (
          <div ref={content} className="flex w-full flex-col">
            {rows.map((row) => (
              <RowView key={row.key} row={row} actions={actions} />
            ))}
          </div>
        )}
      </div>
      <p
        aria-live="polite"
        className="pointer-events-none absolute bottom-1 left-5 text-micro text-muted italic"
      >
        {typingWords}
      </p>
      {showJump ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <div className="pointer-events-auto">
            <Button role="secondary" size="sm" onClick={toBottom}>
              {unseen > 0
                ? fillCopy(copy.chat.jumpLatestCount, {
                    count: numberFormat(copy.locale).format(unseen),
                  })
                : copy.chat.jumpLatest}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* `actions` is handed to every row as is: a new function redraws the rows, so what it returns
   follows the application's state (a busy button). Wrap it in `useCallback` to keep the rows
   still — or declare the actions once (`messageActions`), which never redraws a row. */
type RowActions = ((message: ChatMessage) => ReactNode) | undefined;

function RowView({ row, actions }: { row: Row; actions: RowActions }) {
  if (row.kind === "day") return <DayRow label={row.label} />;
  if (row.kind === "unread") return <UnreadRule />;
  return <MessageRow message={row.message} first={row.first} actions={actions} />;
}

function DayRow({ label }: { label: string }) {
  const { components } = useChat();
  const Own = components.DayRule;
  if (Own !== undefined) return <Own label={label} />;
  return (
    <div className="my-4 flex justify-center">
      <span className="rounded-control border border-line bg-surface px-3 py-1 text-micro font-medium text-muted first-letter:uppercase">
        {label}
      </span>
    </div>
  );
}

function UnreadRule() {
  const copy = useUiCopy();
  return (
    <div
      data-row="unread"
      role="separator"
      aria-label={copy.chat.unreadRule}
      className="my-3 flex items-center gap-2 text-micro font-semibold text-info"
    >
      <span className="h-px flex-1 bg-info/40" aria-hidden />
      {copy.chat.unreadRule}
      <span className="h-px flex-1 bg-info/40" aria-hidden />
    </div>
  );
}

/** One message row, redrawn only when ITS message changes. */
const MessageRow = memo(function MessageRow({
  message,
  first,
  actions,
}: {
  message: AnyMessage;
  first: boolean;
  actions: RowActions;
}) {
  const { components } = useChat();
  const Own = components.Message;
  const value = useMemo(
    () => ({
      message,
      first,
      variant: "bubble" as const,
      extra: actions?.(message as ChatMessage),
    }),
    [message, first, actions],
  );
  return (
    <div className="pb-1">
      <MessageProvider value={value}>
        {Own === undefined ? <MessageView /> : <Own />}
      </MessageProvider>
    </div>
  );
});
