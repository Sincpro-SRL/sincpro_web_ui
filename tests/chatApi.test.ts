import assert from "node:assert/strict";

import {
  activityStream,
  addToThread,
  blockSummary,
  countAfter,
  fillTemplate,
  firstUnread,
  foldEvents,
  formatClock,
  instant,
  messageStatus,
  peaksOf,
  placeholderPeaks,
  readDraft,
  startsRun,
  templateVariables,
  writeDraft,
} from "@sincpro/web-ui";
import { quickFilters, searchPlaceholder } from "@sincpro/web-ui/components/search/discover";
import { test } from "vitest";

/**
 * Context: the chat round's pure rules — where the unread start, what a status is, when a
 * run of one person breaks, how a thread's summary grows, what a block says where only text
 * fits, how a recording becomes a waveform, how the record's activity folds a morning of
 * edits, and what makes the search bar's filters found. The drawing is driven in the stories
 * (`3 · Componentes/Actividad`, `3 · Componentes/Búsqueda`).
 */

const at = (h: number, m: number) => new Date(2026, 11, 7, h, m);

test("the unread start at the id given, or at the first message of somebody else after the last read", () => {
  const list = [
    { id: "a", at: at(9, 0) },
    { id: "b", at: at(9, 5), mine: true },
    { id: "c", at: at(9, 10) },
    { id: "d", at: at(9, 15) },
  ];
  assert.equal(firstUnread(list, { unreadFrom: "c" }), "c");
  assert.equal(firstUnread(list, { unreadFrom: "zz" }), undefined);
  /* My own message after the last read is not unread: the first of somebody else is. */
  assert.equal(firstUnread(list, { lastReadAt: at(9, 1) }), "c");
  assert.equal(firstUnread(list, {}), undefined);
  assert.equal(countAfter(list, "c"), 1);
  assert.equal(countAfter(list, undefined), 0);
});

test("a status is said once: `status` wins, `pending` is the old word for it", () => {
  assert.equal(messageStatus({}), "sent");
  assert.equal(messageStatus({ pending: true }), "pending");
  assert.equal(messageStatus({ pending: true, status: "failed" }), "failed");
});

test("a run breaks on another author, another side, a note, or a long pause — in either order", () => {
  const ana = (min: number, extra: object = {}) => ({
    author: "Ana",
    at: at(9, min),
    ...extra,
  });
  assert.equal(startsRun([ana(0), ana(3)], 1), false);
  /* Read newest first, as the record's activity does: the gap's sign does not matter. */
  assert.equal(startsRun([ana(3), ana(0)], 1), false);
  assert.equal(startsRun([ana(0), ana(20)], 1), true);
  assert.equal(startsRun([ana(0), ana(1, { internal: true })], 1), true);
  assert.equal(startsRun([ana(0), { author: "Luis", at: at(9, 1) }], 1), true);
  /* Two people with one name are two people when the application says who they are. */
  assert.equal(startsRun([ana(0, { authorId: "1" }), ana(1, { authorId: "2" })], 1), true);
});

test("an answer grows the thread's summary: one more, its time, and its author once", () => {
  const one = addToThread(undefined, { author: "Ana", at: at(9, 0) });
  assert.deepEqual(one, { count: 1, lastAt: at(9, 0), participants: ["Ana"] });
  const two = addToThread({ ...one, resolved: true }, { author: "Ana", at: at(9, 5) });
  assert.equal(two.count, 2);
  assert.deepEqual(two.participants, ["Ana"]);
  assert.equal(two.resolved, true);
});

const WORDS = { voiceNote: "Voice note", video: "Video" };

test("a block says itself in words where only text fits — a notification, a quote", () => {
  assert.equal(blockSummary({ kind: "record", title: "FAC-0418" }, WORDS), "FAC-0418");
  assert.equal(
    blockSummary({ kind: "audio", src: "x", duration: 65 }, WORDS),
    "Voice note · 1:05",
  );
  assert.equal(
    blockSummary({ kind: "audio", src: "x" }, { voiceNote: "Nota de voz", video: "Video" }),
    "Nota de voz",
  );
  assert.equal(
    blockSummary({ kind: "custom", type: "quote", fallback: "Cotización" }, WORDS),
    "Cotización",
  );
  assert.equal(blockSummary({ kind: "custom", type: "quote" }, WORDS), "quote");
  assert.equal(
    blockSummary(
      {
        kind: "actions",
        actions: [
          { id: "a", label: "Sí" },
          { id: "b", label: "No" },
        ],
      },
      WORDS,
    ),
    "Sí · No",
  );
});

test("a clock reads minutes and seconds, and hours only when there are", () => {
  assert.equal(formatClock(7), "0:07");
  assert.equal(formatClock(65.4), "1:05");
  assert.equal(formatClock(3729), "1:02:09");
  assert.equal(formatClock(Number.NaN), "0:00");
});

test("a waveform is the loudest of each slice, scaled, and silence is a low line — never empty", () => {
  const samples = [0, 0.5, 0, -1, 0, 0.25, 0, 0];
  assert.deepEqual(peaksOf(samples, 4), [0.5, 1, 0.25, 0.08]);
  assert.deepEqual(peaksOf([0, 0, 0, 0], 2), [0.08, 0.08]);
  assert.deepEqual(peaksOf([], 4), []);
  /* The same address draws the same bars: a list does not shimmer between renders. */
  assert.deepEqual(placeholderPeaks("a.ogg"), placeholderPeaks("a.ogg"));
  assert.equal(placeholderPeaks("a.ogg", 10).length, 10);
});

const edit = (id: string, min: number, by?: string, error?: string) => ({
  id,
  at: at(9, min),
  by,
  error,
});

test("a sitting of one person's edits folds into one line; two stay two, and a failure never folds", () => {
  const stream = activityStream(
    [],
    [edit("1", 0, "Ana"), edit("2", 2, "Ana"), edit("3", 4, "Ana"), edit("4", 6, "Luis")],
  );
  assert.deepEqual(
    stream.map((item) => item.kind),
    ["event", "fold"],
  );
  const fold = stream[1];
  assert.ok(fold?.kind === "fold");
  assert.equal(fold.by, "Ana");
  assert.deepEqual(
    fold.events.map((event) => event.id),
    ["3", "2", "1"],
  );

  /* A failure in the middle breaks the run: what went wrong stays in sight. */
  const broken = activityStream(
    [],
    [
      edit("1", 0, "Ana"),
      edit("2", 2, "Ana", "boom"),
      edit("3", 4, "Ana"),
      edit("4", 6, "Ana"),
    ],
  );
  assert.deepEqual(
    broken.map((item) => item.kind),
    ["event", "event", "event", "event"],
  );

  /* A long pause is another sitting. */
  const apart = foldEvents(
    activityStream([], [edit("1", 0, "Ana"), edit("2", 2, "Ana"), edit("3", 40, "Ana")], {
      fold: false,
    }),
  );
  assert.equal(apart.filter((item) => item.kind === "fold").length, 0);
  assert.equal(
    activityStream([], [edit("1", 0), edit("2", 1), edit("3", 2)], { fold: false }).length,
    3,
  );
});

test("in the activity a message opens a run unless the one above is the same person's, the same day", () => {
  const stream = activityStream(
    [
      { id: "a", author: "Ana", at: at(9, 0), body: "" },
      { id: "b", author: "Ana", at: at(9, 2), body: "" },
      { id: "c", author: "Ana", at: at(9, 5), body: "" },
    ],
    [{ id: "e", at: at(9, 3) }],
  );
  /* Newest first: c, the event, b, a — the event breaks the run between c and b. */
  assert.deepEqual(
    stream.map((item) =>
      item.kind === "message" ? `${item.message.id}${item.first ? "*" : ""}` : item.kind,
    ),
    ["c*", "event", "b*", "a"],
  );
});

const SPANISH = { locale: "es", search: { placeholderFields: "Buscar por {fields}…" } };

test("the empty bar names where it searches — three fields, joined as alternatives, in a sentence's case", () => {
  assert.equal(
    searchPlaceholder(
      [{ label: "Cliente" }, { label: "NIT" }, { label: "Estado" }, { label: "Vendedor" }],
      SPANISH,
    ),
    "Buscar por cliente, NIT o estado…",
  );
  assert.equal(searchPlaceholder([], SPANISH), undefined);
});

test("the quick filters are the ones marked, in order, submenus included", () => {
  const quick = quickFilters([
    {
      options: [
        { id: "a", label: "A", quick: true },
        { id: "b", label: "B" },
        { id: "fecha", label: "Fecha", items: [{ id: "hoy", label: "Hoy", quick: true }] },
      ],
    },
    { options: [{ id: "c", label: "C", quick: true }] },
  ]);
  assert.deepEqual(
    quick.map((option) => option.id),
    ["a", "hoy", "c"],
  );
  assert.deepEqual(quickFilters(undefined), []);
});

test("a template's variables are read in order, each once, and a blank stays visible as written", () => {
  assert.deepEqual(templateVariables("Hola {{1}}, tu {{ factura }} vence el {{2}}. {{1}}"), [
    "1",
    "factura",
    "2",
  ]);
  assert.equal(
    fillTemplate("Hola {{1}}, vence el {{2}}.", { "1": "Ana", "2": "" }),
    "Hola Ana, vence el {{2}}.",
  );
  assert.equal(
    blockSummary(
      { kind: "template", body: "Hola {{1}}\nsegunda", values: { "1": "Ana" } },
      WORDS,
    ),
    "Hola Ana",
  );
  assert.equal(
    blockSummary({ kind: "template", header: "Recordatorio", body: "x" }, WORDS),
    "Recordatorio",
  );
});

test("without a browser a draft is nothing, and writing one does not throw", () => {
  writeDraft("k", "hola");
  assert.equal(readDraft("k"), "");
});

test("a bare day is that day here, not UTC midnight — a plan due today is not overdue in La Paz", () => {
  assert.equal(instant("2026-12-10"), new Date(2026, 11, 10).getTime());
  assert.equal(instant("2026-12-10T08:00:00Z"), Date.UTC(2026, 11, 10, 8));
  assert.equal(instant(new Date(2026, 0, 1)), new Date(2026, 0, 1).getTime());
});
