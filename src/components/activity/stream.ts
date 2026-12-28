/* The record's activity, as a list: who wrote and what was logged, one stream by time, with
   the system's small edits folded. Pure — no React — so it is tested in node and a server
   prepares the same stream the panel draws. */

import { dayKey, instant, startsRun } from "@sincpro/web-ui/components/chat/model";

/** What the stream needs to know of a message. */
type StreamMessage = {
  id: string;
  author: string;
  authorId?: string;
  mine?: boolean;
  side?: "incoming" | "active";
  internal?: boolean;
  at: Date | string | number;
};

/** What the stream needs to know of an event. */
type StreamEvent = {
  id: string;
  at: Date | string | number;
  by?: string;
  error?: string;
};

/** One line of the activity, newest first. A `fold` is a run of events read as one. */
export type StreamItem<Message extends StreamMessage, Happening extends StreamEvent> =
  | { kind: "message"; at: number; id: string; message: Message; first: boolean }
  | { kind: "event"; at: number; id: string; event: Happening }
  | {
      kind: "fold";
      at: number;
      id: string;
      by: string | undefined;
      events: readonly Happening[];
    };

/** How many consecutive events of one author fold into one line. Two still read as two. */
export const FOLD_FROM = 3;

/** How far apart two events of one author may be and still be one sitting. */
export const FOLD_GAP_MS = 15 * 60 * 1000;

/**
 * Folds the runs of events one author made in one sitting into one line — «4 cambios de Ana».
 *
 * Context: an edit session logs one event per save, and Odoo's chatter shows them all: a
 * record touched ten times in a morning pushes the one message that mattered off the panel.
 * A run folds when it is `FOLD_FROM` or longer, by the same author (the system counts as one),
 * on the same day, each within `FOLD_GAP_MS` of the next. A failure never folds: what went
 * wrong stays in sight, and it breaks the run around it.
 */
export function foldEvents<Message extends StreamMessage, Happening extends StreamEvent>(
  items: readonly StreamItem<Message, Happening>[],
  from = FOLD_FROM,
): StreamItem<Message, Happening>[] {
  const out: StreamItem<Message, Happening>[] = [];
  let run: Extract<StreamItem<Message, Happening>, { kind: "event" }>[] = [];

  const flush = () => {
    if (run.length >= from) {
      const head = run[0]!;
      out.push({
        kind: "fold",
        at: head.at,
        id: `f-${head.id}`,
        by: head.event.by,
        events: run.map((item) => item.event),
      });
    } else {
      out.push(...run);
    }
    run = [];
  };

  for (const item of items) {
    if (item.kind !== "event" || item.event.error !== undefined) {
      flush();
      out.push(item);
      continue;
    }
    const last = run[run.length - 1];
    const joins =
      last !== undefined &&
      last.event.by === item.event.by &&
      dayKey(new Date(last.at)) === dayKey(new Date(item.at)) &&
      Math.abs(last.at - item.at) <= FOLD_GAP_MS;
    if (!joins) flush();
    run.push(item);
  }
  flush();
  return out;
}

/**
 * The stream: messages and events merged newest first, each message marked when it opens a
 * run of its author (the face and the name are drawn only then), and the events folded.
 * `fold: false` keeps every event on its own line.
 */
export function activityStream<Message extends StreamMessage, Happening extends StreamEvent>(
  messages: readonly Message[],
  events: readonly Happening[],
  options: { fold?: boolean } = {},
): StreamItem<Message, Happening>[] {
  const merged = [
    ...messages.map((message) => ({
      kind: "message" as const,
      at: instant(message.at),
      id: `m-${message.id}`,
      message,
      first: true,
    })),
    ...events.map((event) => ({
      kind: "event" as const,
      at: instant(event.at),
      id: `e-${event.id}`,
      event,
    })),
  ].sort((x, y) => y.at - x.at);

  /* A run is broken by anything drawn between two messages, and by the day's rule. */
  const marked: StreamItem<Message, Happening>[] = merged.map((item, index) => {
    if (item.kind !== "message") return item;
    const above = merged[index - 1];
    const continues =
      above?.kind === "message" &&
      dayKey(new Date(above.at)) === dayKey(new Date(item.at)) &&
      !startsRun([above.message, item.message], 1);
    return { ...item, first: !continues };
  });
  return options.fold === false ? marked : foldEvents(marked);
}
