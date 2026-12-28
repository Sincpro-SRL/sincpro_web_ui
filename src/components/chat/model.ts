/* ==================================================================== *
 *  THE CHAT MODEL — the shapes a conversation is made of, and the pure rules
 *  that turn them into a thread: which day a message belongs to, what the day
 *  is called, where the unread ones start, when a run of one voice ends.
 *  No React here, so the rules are tested in Node.
 *
 *  ── One message for the chat and the record's activity ───────────────
 *
 *  The chat (`ChatMessage`) and the record's activity (`Message`) were two copies
 *  of the same shape that drifted: one learned `pending`, the other `internal`.
 *  `MessageCore` is what both ARE — who, what, its blocks, files, reactions, its
 *  thread, how it was handled — and each adds only what is its own: the chat a
 *  `Date`, the activity a looser `at` and the internal note.
 * ==================================================================== */

import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
import type { MessageBlock } from "@sincpro/web-ui/components/chat/blocks";
import { dateTimeFormat } from "@sincpro/web-ui/foundations/formatters";
import { richTextPlain } from "@sincpro/web-ui/primitives/value/richTextPlain";

/** Which edge a message sits on. `active` is the person chatting (the right, in a
 *  left-to-right page). `incoming` is the other side. */
export type ChatSide = "incoming" | "active";

/** One emoji and how many people added it. `mine` = the viewer is one of them. */
export type ChatReaction = {
  emoji: string;
  count: number;
  mine?: boolean;
};

/** A short quote of the message this one answers. Plain: the excerpt is not a second page. */
export type ChatReply = {
  author: string;
  excerpt: string;
};

/**
 * Where a sent message is. Said, never a silent success:
 *     pending   written, not yet confirmed by the server — «Enviando…»
 *     sent      the server has it (the default: nothing is drawn)
 *     failed    it did not leave — «No se envió», and «Reintentar» when the app can
 *     read      the other side saw it — «Visto». Only worth it in a chat of a few people.
 */
export type ChatStatus = "pending" | "sent" | "failed" | "read";

/** What a message's thread holds, as its root shows it: «3 respuestas · última hace 2 h». */
export type ChatThreadSummary = {
  /** How many answers. Zero = no thread yet. */
  count: number;
  /** When the last answer came. */
  lastAt?: Date | string | number;
  /** Who answered, in the order the faces go. */
  participants?: readonly string[];
  /** Somebody closed it: the conversation reached its conclusion. */
  resolved?: boolean;
  /** Answers the viewer has not read. */
  unread?: number;
};

/** What a chat message and an activity message share. */
export type MessageCore = {
  id: string;
  /** Who wrote it, as the screen names them: «Ana Ruiz». */
  author: string;
  /** Who wrote it, as the application knows them. Two people called «Ana» are two runs. */
  authorId?: string;
  /** Their photo. Without it, the initials. */
  avatar?: string;
  /** The text. Plain by default. `html` is rich text, drawn sanitized — a message may be
   *  formatted, and it is still not a page of its own. */
  body: string;
  /** `html` = `body` is rich text. Absent = plain, so a `<` in the words stays a `<`. */
  format?: "plain" | "html";
  /** Written by the person looking at the thread. Their bubble sits on the active side. */
  mine?: boolean;
  /** Which edge the bubble sits on. Absent: `mine` is active, and the rest are incoming. */
  side?: ChatSide;
  /** Sent but not yet confirmed. The same as `status: "pending"`, kept for the apps that set it. */
  pending?: boolean;
  /** Where it is: pending, sent, failed, read. */
  status?: ChatStatus;
  /** What this message answers, drawn as a quote above the words. */
  reply?: ChatReply;
  /** What people added under the words. The application owns the counts. */
  reactions?: readonly ChatReaction[];
  /** The files it carries. An image is drawn, an audio and a video play where they are, the
   *  rest are cards (`FileList`). A message may be only its files: then `body` is empty. */
  files?: readonly AttachmentFile[];
  /** Typed content under the words — a record's card, buttons, an approval, a voice note,
   *  a meeting, a link — as DATA, so a server (or an assistant) can send it without React. */
  blocks?: readonly MessageBlock[];
  /** When it was last edited. Present = «(editado)» beside the time. */
  editedAt?: Date | string | number;
  /** It was deleted: the row says so, and keeps its place so the replies still make sense. */
  deleted?: boolean;
  /** Fixed at the top of the conversation or the record. */
  pinned?: boolean;
  /** The answers this message gathered, in a thread of its own. */
  thread?: ChatThreadSummary;
};

export type ChatMessage = MessageCore & {
  at: Date;
};

/** Any message a thread draws: the chat's, or the activity's with a looser time. */
export type AnyMessage = MessageCore & {
  at: Date | string | number;
  /** An internal note: it stays inside. The record's activity draws it differently. */
  internal?: boolean;
};

export type DayGroup = {
  /** `YYYY-MM-DD` in local time: a stable key, and the day's identity. */
  key: string;
  day: Date;
  messages: ChatMessage[];
};

/** An instant as milliseconds, whatever form it came in. */
export function instant(when: Date | string | number): number {
  if (when instanceof Date) return when.getTime();
  /* A bare day —«2026-12-10», what Odoo sends for a deadline or an all-day event— is that
     day HERE. `new Date("2026-12-10")` reads it as UTC midnight, which in La Paz is the 9th
     at 20:00: a plan due today drew «Vencida» and an all-day event the day before. */
  if (typeof when === "string") {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(when);
    if (day !== null)
      return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime();
  }
  return new Date(when).getTime();
}

/** The local calendar day of a date, as `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${month}-${day}`;
}

/** Messages in the order they were written, cut into the days they were written on.
 *  The input may come unsorted (a reconnect delivers out of order); the output never is. */
export function groupByDay(messages: readonly ChatMessage[]): DayGroup[] {
  const ordered = [...messages].sort((one, other) => one.at.getTime() - other.at.getTime());
  const groups: DayGroup[] = [];
  for (const message of ordered) {
    const key = dayKey(message.at);
    const last = groups[groups.length - 1];
    if (last !== undefined && last.key === key) {
      last.messages.push(message);
    } else {
      const day = new Date(
        message.at.getFullYear(),
        message.at.getMonth(),
        message.at.getDate(),
      );
      groups.push({ key, day, messages: [message] });
    }
  }
  return groups;
}

/** A day's name for the separator: «Hoy», «Ayer», or the date written out — with the year
 *  only when it is not this one. */
export function dayLabel(
  day: Date,
  now: Date,
  words: { today: string; yesterday: string },
  locale: string,
): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dayKey(day) === dayKey(now)) return words.today;
  if (dayKey(day) === dayKey(yesterday)) return words.yesterday;
  return dateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: day.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(day);
}

/** The edge a message is drawn on. `side` wins; otherwise the viewer's own message is active. */
export function messageSide(message: { mine?: boolean; side?: ChatSide }): ChatSide {
  return message.side ?? (message.mine === true ? "active" : "incoming");
}

/** Where a message is. `pending` is the old way of saying `status: "pending"`. */
export function messageStatus(message: {
  pending?: boolean;
  status?: ChatStatus;
}): ChatStatus {
  if (message.status !== undefined) return message.status;
  return message.pending === true ? "pending" : "sent";
}

/** How long two messages of one person still read as one run. Past this, the name returns —
 *  the same pause a channel uses before it treats the next line as a new turn. */
export const RUN_GAP_MS = 7 * 60 * 1000;

/** From how many rows (messages and day rules) `ChatThread` draws only what is in view. */
export const CHAT_WINDOW_FROM = 150;

type RunMessage = Pick<MessageCore, "author" | "authorId" | "mine" | "side"> & {
  at: Date | string | number;
  internal?: boolean;
};

/** Whether a message opens a new run from its author: the name is drawn only then. The list
 *  may read either way — oldest first (a chat) or newest first (a record's activity): what
 *  counts is the gap between neighbours, not its sign. */
export function startsRun(messages: readonly RunMessage[], index: number): boolean {
  if (index === 0) return true;
  const previous = messages[index - 1];
  const current = messages[index];
  if (previous === undefined || current === undefined) return true;
  const who = (month: RunMessage) => month.authorId ?? month.author;
  if (who(previous) !== who(current) || messageSide(previous) !== messageSide(current)) {
    return true;
  }
  if ((previous.internal === true) !== (current.internal === true)) return true;
  return Math.abs(instant(current.at) - instant(previous.at)) > RUN_GAP_MS;
}

/**
 * Where the unread messages start, in a list read oldest first: the id the application
 * says (`unreadFrom`), or the first message after the instant it last read (`lastReadAt`).
 * `undefined` = nothing unread. The viewer's own messages never count as unread.
 */
export function firstUnread(
  messages: readonly { id: string; at: Date | string | number; mine?: boolean }[],
  from: { unreadFrom?: string; lastReadAt?: Date | string | number },
): string | undefined {
  if (from.unreadFrom !== undefined) {
    return messages.some((message) => message.id === from.unreadFrom)
      ? from.unreadFrom
      : undefined;
  }
  if (from.lastReadAt === undefined) return undefined;
  const read = instant(from.lastReadAt);
  return messages.find((message) => message.mine !== true && instant(message.at) > read)?.id;
}

/** How many messages arrived after the one with this id — the «3 nuevos» of the button that
 *  takes you down. */
export function countAfter(
  messages: readonly { id: string }[],
  id: string | undefined,
): number {
  if (id === undefined) return 0;
  const at = messages.findIndex((message) => message.id === id);
  return at === -1 ? 0 : messages.length - at - 1;
}

/** How much of a message a quote keeps. Past this, the rest is an ellipsis. */
const EXCERPT = 140;

/** The words of a message, short enough to quote. HTML is reduced to its text first. */
export function replyExcerpt(
  body: string,
  format: "plain" | "html" = "plain",
  max = EXCERPT,
): string {
  const words = (format === "html" ? richTextPlain(body) : body).replace(/\s+/g, " ").trim();
  if (words.length <= max) return words;
  return `${words.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

/** The quote a reply carries: who wrote the message, and a short plain excerpt of it. */
export function replyTo(message: {
  author: string;
  body: string;
  format?: "plain" | "html";
}): ChatReply {
  return {
    author: message.author,
    excerpt: replyExcerpt(message.body, message.format ?? "plain"),
  };
}

/** Add this emoji, or take it back when the viewer already did. A count that reaches zero
 *  leaves the list. The input is not changed. */
export function toggleReaction(
  reactions: readonly ChatReaction[] | undefined,
  emoji: string,
): ChatReaction[] {
  const list = reactions ?? [];
  const found = list.find((reaction) => reaction.emoji === emoji);
  if (found === undefined) return [...list, { emoji, count: 1, mine: true }];
  return list.flatMap((reaction) => {
    if (reaction.emoji !== emoji) return [reaction];
    const count = reaction.count + (reaction.mine === true ? -1 : 1);
    if (count <= 0) return [];
    return [{ ...reaction, count, mine: reaction.mine !== true }];
  });
}

/**
 * A thread's summary after one more answer: the count up, the last time now, the author in
 * the faces once. What an application writes on the root when somebody answers in its thread.
 */
export function addToThread(
  summary: ChatThreadSummary | undefined,
  answer: { author: string; at: Date | string | number },
): ChatThreadSummary {
  const participants = summary?.participants ?? [];
  return {
    ...summary,
    count: (summary?.count ?? 0) + 1,
    lastAt: answer.at,
    participants: participants.includes(answer.author)
      ? participants
      : [...participants, answer.author],
  };
}
