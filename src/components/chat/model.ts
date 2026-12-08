/* ==================================================================== *
 *  THE CHAT MODEL — the shapes a conversation is made of, and the pure rules
 *  that turn them into a thread: which day a message belongs to, what the day
 *  is called. No React here, so the rules are tested in Node.
 * ==================================================================== */

import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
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

export type ChatMessage = {
  id: string;
  /** Who wrote it, as the screen names them: «Ana Ruiz». */
  author: string;
  /** The text. Plain by default. `html` is rich text, drawn sanitized — a message may be
   *  formatted, and it is still not a page of its own. */
  body: string;
  /** `html` = `body` is rich text. Absent = plain, so a `<` in the words stays a `<`. */
  format?: "plain" | "html";
  at: Date;
  /** Written by the person looking at the thread. Their bubble sits on the active side —
   *  the trailing edge, the right when the page is read left to right. */
  mine?: boolean;
  /** Which edge the bubble sits on. `active` is the person who is chatting; `incoming` is
   *  everyone else. Absent: `mine` is active, and the rest are incoming. Set it when the
   *  edge and `mine` are not the same thing — a transcript that keeps every line on the
   *  leading edge, or a message that should read as the active side without being theirs. */
  side?: ChatSide;
  /** Sent but not yet confirmed by the server. Said, never a silent success. */
  pending?: boolean;
  /** What this message answers, drawn as a quote above the words. */
  reply?: ChatReply;
  /** What people added under the words. The application owns the counts. */
  reactions?: readonly ChatReaction[];
  /** The files it carries, drawn under the text as cards (`FileList`). A message may be
   *  only its files: then `body` is empty. One still uploading says so with its progress. */
  files?: readonly AttachmentFile[];
};

export type DayGroup = {
  /** `YYYY-MM-DD` in local time: a stable key, and the day's identity. */
  key: string;
  day: Date;
  messages: ChatMessage[];
};

/** The local calendar day of a date, as `YYYY-MM-DD`. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Messages in the order they were written, cut into the days they were written on.
 *  The input may come unsorted (a reconnect delivers out of order); the output never is. */
export function groupByDay(messages: readonly ChatMessage[]): DayGroup[] {
  const ordered = [...messages].sort((a, b) => a.at.getTime() - b.at.getTime());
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

/** A day's name for the separator: «Hoy», «Ayer», or the date written out. */
export function dayLabel(
  day: Date,
  now: Date,
  words: { today: string; yesterday: string },
  locale: string,
): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dayKey(day) === dayKey(now)) return words.today;
  if (dayKey(day) === dayKey(yesterday)) return words.yesterday;
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(day);
}

/** The edge a message is drawn on. `side` wins; otherwise the viewer's own message is active. */
export function messageSide(message: { mine?: boolean; side?: ChatSide }): ChatSide {
  return message.side ?? (message.mine === true ? "active" : "incoming");
}

/** How long two messages of one person still read as one run. Past this, the name returns —
 *  the same pause a channel uses before it treats the next line as a new turn. */
export const RUN_GAP_MS = 7 * 60 * 1000;

/** Whether a message opens a new run from its author: the name is drawn only then. */
export function startsRun(messages: readonly ChatMessage[], index: number): boolean {
  if (index === 0) return true;
  const previous = messages[index - 1];
  const current = messages[index];
  if (previous === undefined || current === undefined) return true;
  if (previous.author !== current.author || messageSide(previous) !== messageSide(current)) {
    return true;
  }
  return current.at.getTime() - previous.at.getTime() > RUN_GAP_MS;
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
