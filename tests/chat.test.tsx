import assert from "node:assert/strict";

import {
  appendEmoji,
  ChatComposer,
  type ChatMessage,
  ChatThread,
  dayLabel,
  groupByDay,
  messageSide,
  replyExcerpt,
  replyTo,
  startsRun,
  toggleReaction,
} from "@sincpro/web-ui";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { test } from "vitest";

/**
 * Context: the thread is read in time order, cut into days, and a day has a name. These
 * rules are pure, so they are checked here without a browser; the thread's scrolling and the
 * composer's Enter are behaviour, and they are the stories' `play`.
 */

const msg = (id: string, author: string, at: Date, mine = false): ChatMessage => ({
  id,
  author,
  body: id,
  at,
  mine,
});

test("messages come out in time order even when they arrive out of order, cut by day", () => {
  const groups = groupByDay([
    msg("c", "Ana", new Date(2026, 10, 4, 9, 0)),
    msg("a", "Ana", new Date(2026, 10, 3, 18, 0)),
    msg("b", "Andrés", new Date(2026, 10, 3, 8, 0), true),
  ]);
  assert.deepEqual(
    groups.map((g) => g.messages.map((m) => m.id)),
    [["b", "a"], ["c"]],
  );
  assert.equal(groups[0]?.key, "2026-11-03");
});

test("a day is named Hoy and Ayer, and older days are written out", () => {
  const now = new Date(2026, 10, 4, 15, 0);
  const words = { today: "Hoy", yesterday: "Ayer" };
  assert.equal(dayLabel(new Date(2026, 10, 4, 1, 0), now, words, "es"), "Hoy");
  assert.equal(dayLabel(new Date(2026, 10, 3, 23, 0), now, words, "es"), "Ayer");
  assert.match(dayLabel(new Date(2026, 9, 20), now, words, "es"), /20/);
});

test("a message draws its author's name only where a run of one author starts", () => {
  const run = [
    msg("1", "Ana", new Date(2026, 10, 4, 9)),
    msg("2", "Ana", new Date(2026, 10, 4, 9, 1)),
    msg("3", "Andrés", new Date(2026, 10, 4, 9, 2), true),
    msg("4", "Ana", new Date(2026, 10, 4, 9, 3)),
  ];
  assert.deepEqual(
    run.map((_, i) => startsRun(run, i)),
    [true, false, true, true],
  );
});

test("a run breaks when the same person writes again after the pause", () => {
  const run = [
    msg("1", "Ana", new Date(2026, 10, 4, 9, 0)),
    msg("2", "Ana", new Date(2026, 10, 4, 9, 7)),
    msg("3", "Ana", new Date(2026, 10, 4, 9, 15)),
  ];
  assert.deepEqual(
    run.map((_, i) => startsRun(run, i)),
    [true, false, true],
  );
});

test("a reaction is added, taken back, and dropped when nobody keeps it", () => {
  const added = toggleReaction(undefined, "👍");
  assert.deepEqual(added, [{ emoji: "👍", count: 1, mine: true }]);
  const both = toggleReaction(added, "🔥");
  assert.equal(both.length, 2);
  const back = toggleReaction(added, "👍");
  assert.deepEqual(back, []);
});

test("an emoji joins the words with a space, and not after one that is already there", () => {
  assert.equal(appendEmoji("", "👍"), "👍");
  assert.equal(appendEmoji("hola", "👍"), "hola 👍");
  assert.equal(appendEmoji("hola ", "👍"), "hola 👍");
  assert.equal(appendEmoji("hola\n", "👍"), "hola\n👍");
});

test("the composer draws the send button disabled while the text is empty", () => {
  const html = renderToStaticMarkup(<ChatComposer onSend={() => undefined} />);
  /* The default copy is English; the application installs Spanish with installCopy. */
  assert.match(html, />Send</);
  assert.match(html, /aria-label="Message"/);
  assert.match(html, /aria-label="Emoji"/);
  assert.match(html, /disabled/);
});

test("a rich message is words on the server, with its quote and its reaction", () => {
  const html = renderToStaticMarkup(
    <ChatThread
      now={new Date(2026, 10, 4, 15, 40)}
      messages={[
        {
          id: "h",
          author: "Ana",
          at: new Date(2026, 10, 4, 15, 36),
          format: "html",
          body: "<p>Quedan <strong>dos entregas</strong></p><script>alert(1)</script>",
          reply: { author: "Luis", excerpt: "¿cuándo?" },
          reactions: [{ emoji: "👍", count: 2, mine: true }],
        },
      ]}
    />,
  );
  assert.match(html, /dos entregas/);
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /<strong/);
  assert.match(html, /In reply to Luis: ¿cuándo\?/);
  assert.match(html, /👍, 2/);
  assert.match(html, /data-side="incoming"/);
  assert.doesNotMatch(html, /data-side="active"/);
  assert.doesNotMatch(html, /aria-label="Reply"/);
});

test("the person chatting sits on the active side, and side can place a message on either edge", () => {
  assert.equal(messageSide({}), "incoming");
  assert.equal(messageSide({ mine: true }), "active");
  assert.equal(messageSide({ mine: true, side: "incoming" }), "incoming");
  assert.equal(messageSide({ side: "active" }), "active");

  const samePerson = [
    msg("1", "Ana", new Date(2026, 10, 4, 9, 0), true),
    { ...msg("2", "Ana", new Date(2026, 10, 4, 9, 1), true), side: "incoming" as const },
  ];
  assert.deepEqual(
    samePerson.map((_, i) => startsRun(samePerson, i)),
    [true, true],
  );

  const html = renderToStaticMarkup(
    <ChatThread
      now={new Date(2026, 10, 4, 15, 40)}
      messages={[
        msg("in", "Ana", new Date(2026, 10, 4, 15, 0)),
        msg("out", "Andrés", new Date(2026, 10, 4, 15, 1), true),
        { ...msg("forced", "Ana", new Date(2026, 10, 4, 15, 2)), side: "active" },
      ]}
    />,
  );
  assert.equal(html.match(/data-side="incoming"/g)?.length, 1);
  assert.equal(html.match(/data-side="active"/g)?.length, 2);
  assert.match(html, /justify-end/);
});

/* The floating bar is a `lazyComponent`: waited for, as a streaming server render does. */
async function awaited(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
}

test("a reply keeps a short plain excerpt, and the thread offers the button when it can start one", async () => {
  assert.equal(replyExcerpt("  hola   mundo  "), "hola mundo");
  assert.equal(replyExcerpt("<p>Hola <strong>Ana</strong></p>", "html"), "Hola Ana");
  assert.equal(replyExcerpt("abcdef", "plain", 4), "abc…");
  assert.deepEqual(replyTo({ author: "Ana", body: "<p>mañana</p>", format: "html" }), {
    author: "Ana",
    excerpt: "mañana",
  });

  const html = await awaited(
    <ChatThread
      now={new Date(2026, 10, 4, 15, 40)}
      onReply={() => undefined}
      messages={[msg("1", "Ana", new Date(2026, 10, 4, 15, 0))]}
    />,
  );
  assert.match(html, /aria-label="Reply"/);

  const composer = renderToStaticMarkup(
    <ChatComposer
      onSend={() => undefined}
      replying={{ author: "Ana", excerpt: "mañana" }}
      onCancelReply={() => undefined}
    />,
  );
  assert.match(composer, /In reply to Ana: mañana/);
  assert.match(composer, /Cancel the reply/);
});
