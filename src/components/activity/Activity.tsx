"use client";

import type { ActivityPlan } from "@sincpro/web-ui/components/activity/ActivitySections";
import type { Message } from "@sincpro/web-ui/components/activity/Messages";
import { activityStream, type StreamItem } from "@sincpro/web-ui/components/activity/stream";
import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
import {
  type ChatComponents,
  type ChatConfig,
  ChatScope,
  useChat,
  useChatScope,
} from "@sincpro/web-ui/components/chat/context";
import {
  EditingScope,
  MessageProvider,
  useMessage,
} from "@sincpro/web-ui/components/chat/messageContext";
import { dayKey, dayLabel, instant } from "@sincpro/web-ui/components/chat/model";
import { usePagination } from "@sincpro/web-ui/components/listing/pages";
import { Pagination } from "@sincpro/web-ui/components/listing/Pagination";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useFormStyle } from "@sincpro/web-ui/foundations/form";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { type NoteEntry, useNoteEntries } from "@sincpro/web-ui/primitives/field/note";
import { Callout, type CalloutProps } from "@sincpro/web-ui/primitives/notice/Callout";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";
import {
  Activity as ActivityIcon,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleDot,
  CornerDownRight,
  History,
  Info,
  Layers,
  LayoutList,
  Lock,
  type LucideIcon,
  MessageSquare,
  OctagonAlert,
  PanelRightClose,
  PanelRightOpen,
  PencilLine,
  TriangleAlert,
} from "lucide-react";
import { Fragment, type ReactNode, useId, useMemo, useState } from "react";

/* ==================================================================== *
 *  ACTIVITY — everything AROUND a record, in one column.
 *
 *  Odoo calls it the chatter. Here it is the record's activity: not the
 *  record's data but its situation — two questions, answered one above the
 *  other and never mixed, BOTH always in sight:
 *
 *      Avisos           what is true NOW: the record's notices (`Record.Notice`),
 *                       each with its action, and the notes of its fields and
 *                       rows, each saying what it belongs to and taking you there.
 *                       A notice has no date — it is a state. Compact: the first
 *                       three, and the rest one press away, so a record with ten
 *                       notices never pushes its history out of sight.
 *      Línea de tiempo  what HAPPENED, in order: the messages, the internal notes
 *                       and the system's events interleaved by time, newest first,
 *                       separated by day («Hoy», «Ayer», «13 de octubre») — the
 *                       record's history read top to bottom. It is what everybody
 *                       reads, so it is never behind a switch. Filters narrow it
 *                       to one kind (messages, notes, events). The box to write in
 *                       heads it, already open: the channel (a message, a note,
 *                       WhatsApp, mail) is a chip on the box, and the chosen chip
 *                       lifts. Everyone's writing stays in one column, the viewer's
 *                       row in their colour; a note is a warm row with the lock,
 *                       not a bar down one edge; an event is a fact with its icon.
 *
 *  Grouping the history by KIND (all messages, then all events) broke the one
 *  thing a history is for: knowing what came before what — that the price was
 *  changed AFTER the customer complained. So it is one stream, by time.
 *
 *  What is WRONG with the record (`tone="bad"`) is not here: it stays visible
 *  between the rail and the sheet, where nobody can fold it away.
 *
 *  ── At the right of the sheet, or below it ──────────────────────────
 *
 *  `layout="auto"` (the default) asks the record's page (`@container/page`,
 *  which `Record` declares) whether it is `--container-beside` wide: then the
 *  panel is a column at the RIGHT of the sheet —`--container-activity`, growing on a wide
 *  page to what the sheet leaves, up to `--container-activity-wide`—, joined
 *  to it. Narrower, it is a card below the sheet, at the sheet's width, with the
 *  same two parts. `below` always puts it below.
 *  Standalone —outside a record— there is no such container: the card.
 *
 *  ── Open by default, and folded it still says something ─────────────
 *
 *  On a big screen you see directly what the record has. Folded it is a strip
 *  that says how many notices, messages and entries there are — nothing hides
 *  silently. Remembering it between records is the app's (`open`).
 * ==================================================================== */

/**
 * Something the system noted.
 *
 * Deliberately NOT the product's event: what a story needs to draw one is what happened,
 * when, who, and —when they exist— the three things one ends up going elsewhere to look for.
 *
 *     by       WHO. Absent = the system did it, which is also an answer.
 *     moved    FROM WHAT TO WHAT. «borrador → confirmado» reads at a glance.
 *     changes  WHICH FIELDS, each as it was → as it is: the edit an audit asks about.
 *     error    WHAT failed, whole and verbatim: whoever looks at this screen many
 *              times has no access to the logs.
 */
export type ActivityEvent = {
  id: string;
  /** What happened, in one sentence and in the past tense. */
  label: ReactNode;
  at: Date | string | number;
  tone?: Tone;
  /** Who did it. Absent = the system. */
  by?: string;
  /** The change of state, when there was one. `from` absent = it was born like that. */
  moved?: { from?: string; to: string };
  /** What one needs to know besides the title, when the title is not enough. */
  detail?: ReactNode;
  /** What failed, verbatim. The FIRST line is shown and the rest opens. */
  error?: string;
  /** The dot's icon, when the bolt does not say enough. An event with `changes` and no
   *  icon of its own gets the pencil: it is an edit. */
  icon?: LucideIcon;
  /**
   * The fields an edit changed, each as it WAS and as it IS — Odoo's tracked values. Drawn
   * under the event, always in sight (the first three, the rest one press away): an audit
   * reads «who changed what, from what to what, when» without opening anything. Prefer it to
   * writing «Observación: — → test» into `detail`, which can only be read, not scanned.
   */
  changes?: readonly ActivityChange[];
};

/**
 * One field an edit changed: what it is called, what it held, what it holds. `from` / `to`
 * absent, `null` or `""` mean EMPTY — written «vacío», because «—» beside an arrow reads as
 * a dash somebody typed.
 */
export type ActivityChange = {
  field: string;
  from?: ReactNode;
  to?: ReactNode;
};

/** A notice of the record, as the panel lists it: a `Callout` without its × label. */
export type ActivityAlert = Omit<CalloutProps, "dismissLabel">;

/** `auto`: beside the sheet when the record is wide, below when not. `below`: always below. */
export type ActivityLayout = "auto" | "below";

/** What the timeline shows: everything, or one kind of entry. */
type StreamFilter = "all" | "conversation" | "notes" | "events";

export type ActivityProps = {
  /** What people wrote. Absent —not empty— while there is no service behind it:
   *  an empty thread says «nobody wrote yet», which is a different claim. */
  messages?: readonly Message[];
  /** What the system logged. */
  events?: readonly ActivityEvent[];
  /** What is true now about the record, in urgency order — `Record` passes its notices. */
  alerts?: readonly ActivityAlert[];
  /** The id of the notices section: where the rail's indicator sends the focus. */
  alertsId?: string;
  /** The box to write in, when this record takes messages. It heads the conversation:
   *  writing is the thing you came to do, reading is what you do next. */
  composer?: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** The panel's name. «Actividad» by default. */
  label?: string;
  layout?: ActivityLayout;
  /** Open a file a message carries. Present = its name is a button; WHERE it opens — a
   *  peek, a `FilePreview` — is the application's. */
  onOpenFile?: (file: AttachmentFile, message: Message) => void;
  /** Download a file a message carries by code (a token, a signed URL). Without it, a file
   *  with a `url` downloads by link. Busy while the promise runs; a rejection is said. */
  onDownloadFile?: (file: AttachmentFile, message: Message) => void | Promise<unknown>;
  /** Add this emoji to a message, or take it back. Absent = the reactions are read. */
  onReact?: (message: Message, emoji: string) => void;
  /** The characters the reaction button offers. The short list, unless the application has its own. */
  emoji?: readonly string[];
  /** Start an answer. The application keeps the quote and passes it to `MessageComposer` as `replying`. */
  onReply?: (message: Message) => void;
  /** More actions on a message, written in its floating bar beside the others. */
  actions?: (message: Message) => ReactNode;
  /** Save the new words of one of the viewer's messages: «Editar» edits in place. */
  onEdit?: (message: Message, body: string) => void | Promise<unknown>;
  /** Delete one of the viewer's messages. Return how to bring it back: «Deshacer». */
  onDelete?: ChatConfig["onDelete"];
  /** A block's button (approve, join, open the record) was pressed. */
  onAction?: ChatConfig["onAction"];
  /** Open a message's thread: «Responder en hilo» and the summary become buttons. Where it
   *  opens is `threadOf` — under the message, in the column. */
  onOpenThread?: (message: Message) => void;
  /** The thread drawn UNDER a message — a `ThreadPanel inline` for the one the application
   *  has open, `null` for the rest. In a record's column a side panel has no room: the
   *  answers open where the question is. */
  threadOf?: (message: Message) => ReactNode;
  /** Send again one that failed. */
  onRetry?: (message: Message) => void;
  /** Pin a message to the top of the activity, or take it off. */
  onPin?: (message: Message, pinned: boolean) => void;
  /** Who draws each custom block — the same registry as `ChatProvider`'s. */
  blocks?: ChatConfig["blocks"];
  /** The application's own actions on a message, declared once (its ⋯). */
  messageActions?: ChatConfig["messageActions"];
  /** A row drawn the application's way (`useMessage` + `MessageView.*`). */
  components?: Pick<ChatComponents, "Message">;
  /** What is planned and not done yet — Odoo's scheduled activities. Drawn above the
   *  history: the future of a record is read before its past. */
  planned?: readonly ActivityPlan[];
  /** Close a plan. Present = each plan has its «Marcar como hecha». */
  onPlanDone?: (plan: ActivityPlan) => void | Promise<unknown>;
  /** Fold the runs of one author's small edits into one line — «4 cambios de Ana». On by
   *  default; failures never fold. */
  foldEvents?: boolean;
  /** The «now» the days count from — a story's fixed clock. */
  now?: Date;
};

/* The most urgent tone first: the alerts' count takes the tone of the first. */
const URGENCY: Record<NonNullable<ActivityAlert["tone"]>, number> = {
  bad: 0,
  warn: 1,
  info: 2,
  good: 3,
};

function mostUrgent(
  alerts: readonly { tone?: ActivityAlert["tone"] }[],
): NonNullable<ActivityAlert["tone"]> {
  return alerts.reduce<NonNullable<ActivityAlert["tone"]>>((best, one) => {
    const tone = one.tone ?? "info";
    return URGENCY[tone] < URGENCY[best] ? tone : best;
  }, "good");
}

/* The tone's shape, the same as `Callout`'s: a triangle warns, an «i» informs. */
const ALERT_ICON: Record<NonNullable<ActivityAlert["tone"]>, LucideIcon> = {
  bad: OctagonAlert,
  warn: TriangleAlert,
  info: Info,
  good: CheckCircle2,
};

/* The disc takes the tone, and the icon says which kind of fact it is. A bolt on every
   row made a payment, an edit and a failure the same picture; the tint of the row was
   the only signal, and it was easy to miss beside a message. */
const EVENT_NODE: Record<Tone, string> = {
  neutral: "bg-ink/8 text-muted",
  info: "bg-info/15 text-info",
  good: "bg-good/15 text-good",
  warn: "bg-warn/18 text-warn",
  bad: "bg-bad/12 text-bad",
  accent: "bg-accent/30 text-ink",
};

function eventTone(event: ActivityEvent): Tone {
  if (event.tone === "bad" || event.error !== undefined) return "bad";
  return event.tone ?? "neutral";
}

function eventIcon(event: ActivityEvent): LucideIcon {
  if (event.icon !== undefined) return event.icon;
  if (event.changes !== undefined && event.changes.length > 0) return PencilLine;
  const tone = eventTone(event);
  if (tone === "bad") return OctagonAlert;
  if (tone === "good") return CheckCircle2;
  if (tone === "warn") return TriangleAlert;
  if (tone === "info") return Info;
  if (event.moved !== undefined) return ArrowRightLeft;
  return CircleDot;
}

/** The change of state: from what to what. The old one quiet, the new one in ink. */
const STATE_CHIP =
  "inline-flex max-w-32 min-w-0 items-center truncate rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro";

function Moved({ from, to }: { from?: string; to: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      {from === undefined ? null : (
        <>
          <span className={`${STATE_CHIP} text-muted`}>{from}</span>
          <ArrowRight className="size-3 shrink-0 text-muted" strokeWidth={2.5} aria-hidden />
        </>
      )}
      <span className={`${STATE_CHIP} font-medium text-ink`}>{to}</span>
    </span>
  );
}

/* ── A change you can audit ─────────────────────────────────────────
 *
 * It used to be one grey line in the event's folded detail — «Observación: — → test» — read
 * only after a press, the old value and the new one in the same weight, the empty one a dash.
 * An audit asks three things of an edit, and each gets its own channel:
 *
 *   WHICH field  — its name on its own line, small: the column an eye runs down;
 *   WAS          — `<del>`, muted and struck through: it is gone;
 *   IS           — `<ins>`, in ink: what holds now.
 *
 * Not red and green: before and after are not bad and good (PRINCIPLES §3), and the strike
 * plus the weight already say which is which — to a screen reader too, through `del`/`ins`
 * and a word before each. An empty value is the word «vacío», never a dash. */

const MANY_CHANGES = 3;

function isEmpty(value: ReactNode): boolean {
  return value === undefined || value === null || value === "" || value === false;
}

function ChangeValue({ value, was }: { value: ReactNode; was: boolean }) {
  const copy = useUiCopy();
  const lead = (
    <span className="sr-only">{was ? copy.activity.before : copy.activity.after} </span>
  );
  if (isEmpty(value)) {
    return (
      <span className="text-muted italic">
        {lead}
        {copy.activity.empty}
      </span>
    );
  }
  return was ? (
    <del className="min-w-0 break-words text-muted decoration-muted/70">
      {lead}
      {value}
    </del>
  ) : (
    <ins className="min-w-0 break-words font-medium text-ink no-underline">
      {lead}
      {value}
    </ins>
  );
}

function Changes({ changes }: { changes: readonly ActivityChange[] }) {
  const copy = useUiCopy();
  const [all, setAll] = useState(false);
  const shown = all ? changes : changes.slice(0, MANY_CHANGES);
  return (
    <div
      data-ui="activity.changes"
      className="mb-1 ml-10.5 flex min-w-0 flex-col gap-1.5 rounded-control border border-line px-2.5 py-2"
    >
      <dl className="flex min-w-0 flex-col divide-y divide-line">
        {shown.map((change, at) => (
          <div
            key={`${change.field}\u0000${String(at)}`}
            className="flex min-w-0 flex-col gap-1 py-2 first:pt-0 last:pb-0"
          >
            <dt className="truncate text-micro text-muted">{change.field}</dt>
            <dd className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-meta">
              <ChangeValue value={change.from} was />
              <ArrowRight
                className="size-3 shrink-0 self-center text-muted"
                strokeWidth={2.5}
                aria-hidden
              />
              <ChangeValue value={change.to} was={false} />
            </dd>
          </div>
        ))}
      </dl>
      {changes.length <= MANY_CHANGES ? null : (
        <button
          type="button"
          onClick={() => setAll(!all)}
          aria-expanded={all}
          className="self-start cursor-pointer text-micro text-muted underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {all
            ? copy.activity.less
            : fillCopy(copy.activity.allChanges, { count: changes.length })}
        </button>
      )}
    </div>
  );
}

/** The error: the first line, and the rest one press away — kept, not dropped. */
function ErrorLine({ error }: { error: string }) {
  const copy = useUiCopy();
  const [open, setOpen] = useState(false);
  const lines = error.split("\n");
  const first = lines[0] ?? "";
  const more = lines.length > 1 || first.length > 120;

  return (
    <div className="min-w-0 rounded-control border border-line bg-surface px-2 py-1">
      <p
        className={`min-w-0 font-mono text-micro text-ink ${
          open ? "break-words whitespace-pre-wrap" : "truncate"
        }`}
      >
        {open ? error : first}
      </p>
      {!more ? null : (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="mt-0.5 cursor-pointer text-micro text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          {open ? copy.activity.less : copy.activity.more}
        </button>
      )}
    </div>
  );
}

/**
 * AN EVENT: a row that opens, not a line.
 *
 * Closed it says what happened —in up to two lines, never cut to «se envió …»— and
 * under it who and when, in the quiet size. That second line is what made the narrow
 * column legible: side by side, the name and the date took half the width and the
 * label was clipped to three words. A failure tints the row; the rest stays ink.
 */
function EventEntry({ event }: { event: ActivityEvent }) {
  const copy = useUiCopy();
  const tone = eventTone(event);
  const failed = tone === "bad";
  const edited = event.changes !== undefined && event.changes.length > 0;
  const Icon = eventIcon(event);
  const [open, setOpen] = useState(false);
  const more =
    event.moved !== undefined || event.detail !== undefined || event.error !== undefined;

  const row = (
    <>
      <span
        className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-pill ring-2 ring-surface ${EVENT_NODE[tone]}`}
      >
        <Icon className="size-3" strokeWidth={2.5} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-2 text-meta text-ink">{event.label}</span>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-micro text-muted">
          {/* WHO is the first thing an audit asks: in ink, not in the muted of the date. */}
          <span className="truncate font-medium text-ink">
            {event.by ?? copy.activity.bySystem}
          </span>
          <span aria-hidden>·</span>
          <DateValue when={event.at} format="relative" />
        </span>
      </span>
      {more ? (
        <ChevronRight
          className={`mt-1 size-3.5 shrink-0 text-muted transition-transform duration-(--duration-instant) ${
            open ? "rotate-90" : ""
          }`}
          strokeWidth={2.5}
          aria-hidden
        />
      ) : null}
    </>
  );

  const box = `flex w-full min-w-0 items-start gap-2.5 rounded-control px-2 py-2 text-left ${
    failed ? "bg-bad/6" : ""
  }`;

  return (
    <li className="group/event relative">
      {/* THE RAIL, behind the nodes and across the gap to the next one: what makes this a
          chronology and not lines that happen to have a date. */}
      <span
        aria-hidden
        className="absolute top-8 bottom-0 left-5 w-px bg-line group-last/event:hidden"
      />
      {more ? (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={`${box} cursor-pointer transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary ${
            failed ? "hover:bg-bad/10" : "hover:bg-ink/4"
          }`}
        >
          {row}
        </button>
      ) : (
        <div className={box}>{row}</div>
      )}
      {edited ? <Changes changes={event.changes ?? []} /> : null}
      {!open ? null : (
        <div className="mb-1 ml-10.5 flex min-w-0 flex-col gap-1.5 rounded-control bg-ground px-2.5 py-2">
          {event.moved === undefined ? null : (
            <Moved from={event.moved.from} to={event.moved.to} />
          )}
          {event.detail === undefined ? null : (
            <div className="min-w-0 text-micro text-muted">{event.detail}</div>
          )}
          {event.error === undefined ? null : <ErrorLine error={event.error} />}
        </div>
      )}
    </li>
  );
}

/* The row's drawing —the files, the reactions, the floating bar— is not in a record's first
   load. A streaming server render (Next.js) waits for it, so the messages arrive drawn; in
   the browser the panel opens at once and a message a moment later. */
const MessageView = lazyComponent(
  () => import("@sincpro/web-ui/components/chat/MessageView").then((one) => one.MessageView),
  MessageAuthor,
);

/** Until the row's code arrives, who wrote it — never an empty gap that jumps. */
function MessageAuthor() {
  return <p className="text-body text-muted">{useMessage().message.author}</p>;
}

/* What only some records have arrives when one has it. */
const PlannedSection = lazyComponent(() =>
  import("@sincpro/web-ui/components/activity/ActivitySections").then(
    (one) => one.PlannedSection,
  ),
);
const PinnedSection = lazyComponent(() =>
  import("@sincpro/web-ui/components/activity/ActivitySections").then(
    (one) => one.PinnedSection,
  ),
);

/* ── A message of the activity: the chat's row, in the entry look ─────────
   The same `MessageView` the chat draws — the edit in place, the floating bar, the blocks,
   the voice notes — with relative times and the internal note marked. Its thread, when the
   application has it open, opens UNDER it, indented to the words. */
function ActivityMessage({
  message,
  first,
  extra,
  thread,
}: {
  message: Message;
  first: boolean;
  extra: ReactNode;
  thread?: ReactNode;
}) {
  const { components } = useChat();
  const Own = components.Message;
  const value = useMemo(
    () => ({ message, first, variant: "entry" as const, extra }),
    [message, first, extra],
  );
  return (
    <div className="min-w-0">
      <MessageProvider value={value}>
        {Own === undefined ? <MessageView /> : <Own />}
      </MessageProvider>
      {thread == null ? null : <div className="mt-2 mb-3 ml-8 min-w-0">{thread}</div>}
    </div>
  );
}

/** The node of a row of the rail: a disc in the tone, with the kind's icon. */
function Node({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) {
  return (
    <span
      className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-pill ring-2 ring-surface ${EVENT_NODE[tone]}`}
    >
      <Icon className="size-3" strokeWidth={2.5} aria-hidden />
    </span>
  );
}

/**
 * A RUN OF EDITS, folded: «4 cambios de Ana · hace 1 h». Opens to the edits themselves.
 * See `foldEvents` for when a run folds.
 */
function FoldEntry({
  by,
  events,
  at,
}: {
  by: string | undefined;
  events: readonly ActivityEvent[];
  at: number;
}) {
  const copy = useUiCopy();
  const [open, setOpen] = useState(false);
  const label =
    by === undefined
      ? fillCopy(copy.activity.foldedEventsSystem, { count: events.length })
      : fillCopy(copy.activity.foldedEvents, { count: events.length, who: by });
  return (
    <li className="group/event relative" data-activity-fold="">
      <span
        aria-hidden
        className="absolute top-8 bottom-0 left-5 w-px bg-line group-last/event:hidden"
      />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full min-w-0 cursor-pointer items-start gap-2.5 rounded-control px-2 py-2 text-left transition-colors duration-(--duration-instant) hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
      >
        <Node icon={Layers} tone="neutral" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-meta text-ink">{label}</span>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-micro text-muted">
            <span className="font-medium text-primary">
              {open ? copy.activity.hideChanges : copy.activity.showChanges}
            </span>
            <span aria-hidden>·</span>
            <DateValue when={new Date(at)} format="relative" />
          </span>
        </span>
        <ChevronRight
          className={`mt-1 size-3.5 shrink-0 text-muted transition-transform duration-(--duration-instant) ${
            open ? "rotate-90" : ""
          }`}
          strokeWidth={2.5}
          aria-hidden
        />
      </button>
      {open ? (
        <ol aria-label={label} className="ml-4 flex min-w-0 flex-col">
          {events.map((event) => (
            <EventEntry key={event.id} event={event} />
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** Takes you to the field or row a note belongs to, and lights it for a moment so the eye
 *  lands on it. The light is the system's focus colour, faded out; with reduced motion it
 *  is shown and removed without the fade. */
function goTo(entry: NoteEntry) {
  const target = entry.anchor();
  if (target === null) return;
  const still =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  target.animate(
    [
      {
        boxShadow: "0 0 0 0.125rem var(--color-primary)",
        borderRadius: "var(--radius-control)",
      },
      { boxShadow: "0 0 0 0.125rem transparent", borderRadius: "var(--radius-control)" },
    ],
    { duration: still ? 1 : 1800, easing: "ease-out", delay: still ? 1200 : 300 },
  );
}

/** A field note or row flag in the timeline: its sentence, and WHAT it belongs to — a link
 *  that takes you there. */
function NoteLine({ entry }: { entry: NoteEntry }) {
  const copy = useUiCopy();
  const tone = entry.note.tone ?? "info";
  const Icon = ALERT_ICON[tone];
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => goTo(entry)}
        title={
          entry.owner === ""
            ? undefined
            : fillCopy(copy.activity.goTo, { owner: entry.owner })
        }
        className="flex w-full min-w-0 cursor-pointer items-start gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors duration-(--duration-instant) hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
      >
        <span className={`mt-0.5 shrink-0 ${TONE_TEXT[tone]}`}>
          <Icon className="size-(--size-icon-sm)" strokeWidth={2.25} aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-meta text-ink">{entry.note.label}</span>
          {entry.owner === "" ? null : (
            <span className="flex min-w-0 items-center gap-1 text-micro text-muted">
              <CornerDownRight className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{entry.owner}</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

const TONE_TEXT: Record<NonNullable<ActivityAlert["tone"]>, string> = {
  bad: "text-bad",
  warn: "text-warn",
  info: "text-info",
  good: "text-good",
};

/* The same track as the composer's channels: the chosen filter lifts, and each one carries
   its icon beside the word. A single nowrap bar clipped «Notas» off the 22rem column. */
const FILTER_CHIP =
  "inline-flex min-h-(--size-control-sm) min-w-0 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-meta transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-primary";

function StreamFilters({
  filter,
  onFilter,
  counts,
  hasMessages,
  hasEvents,
}: {
  filter: StreamFilter;
  onFilter: (next: StreamFilter) => void;
  counts: { conversation: number; notes: number; events: number };
  hasMessages: boolean;
  hasEvents: boolean;
}) {
  const copy = useUiCopy();
  const options: { value: StreamFilter; label: string; icon: LucideIcon }[] = [
    { value: "all", label: copy.activity.filterAll, icon: LayoutList },
    ...(hasMessages
      ? [
          {
            value: "conversation" as const,
            label: `${copy.activity.filterConversation} · ${counts.conversation}`,
            icon: MessageSquare,
          },
          {
            value: "notes" as const,
            label: `${copy.activity.filterNotes} · ${counts.notes}`,
            icon: Lock,
          },
        ]
      : []),
    ...(hasEvents
      ? [
          {
            value: "events" as const,
            label: `${copy.activity.filterEvents} · ${counts.events}`,
            icon: History,
          },
        ]
      : []),
  ];
  return (
    <div
      role="group"
      aria-label={copy.activity.filters}
      data-print="none"
      className="flex flex-wrap gap-1.5 rounded-control bg-ink/6 p-1.5"
    >
      {options.map((option) => {
        const selected = filter === option.value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onFilter(option.value)}
            className={mergeClasses(
              FILTER_CHIP,
              selected
                ? "bg-surface font-semibold text-ink shadow-raised"
                : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Everything around a record, in one column: what people write about it, what the system
 *  logged, its notices and what is planned. Odoo's chatter. */
export function Activity({
  messages,
  events,
  alerts = [],
  alertsId: ownAlertsId,
  composer,
  open,
  onToggle,
  label: ownLabel,
  layout = "auto",
  onOpenFile,
  onDownloadFile,
  onReact,
  emoji,
  onReply,
  actions,
  onEdit,
  onDelete,
  onAction,
  onOpenThread,
  threadOf,
  onRetry,
  onPin,
  blocks,
  messageActions,
  components,
  planned,
  onPlanDone,
  foldEvents = true,
  now: ownNow,
}: ActivityProps) {
  const copy = useUiCopy();
  /* The chat's answers, said once for every row: a provider around (an application's
     `ChatProvider`) is merged under these. */
  const scope = useChatScope({
    onOpenFile,
    onDownloadFile,
    onReact,
    emoji,
    onReply,
    onEdit,
    onDelete,
    onAction,
    onOpenThread,
    onRetry,
    onPin,
    blocks,
    messageActions,
    components,
    now: ownNow,
  });
  const now = scope.now ?? new Date();
  const label = ownLabel ?? copy.activity.title;
  const titleId = useId();
  const autoAlertsId = useId();
  const alertsId = ownAlertsId ?? autoAlertsId;
  const auto = layout === "auto";
  /* Beside the sheet it is joined to it — the sheet's right edge is the line between the two.
     In the «settings» and «sections» form styles there is no sheet, only cards on the ground:
     it stands apart. */
  const joined = useFormStyle() === "dense";
  /* The notes of the fields and rows of the record around — `Record` keeps them. */
  const notes = useNoteEntries();

  const byTime = <T extends { at: Date | string | number }>(items: readonly T[]) =>
    [...items].sort((x, y) => instant(y.at) - instant(x.at));
  const said = byTime(messages ?? []);
  const logged = byTime(events ?? []);
  const pinned = said.filter(
    (message) => message.pinned === true && message.deleted !== true,
  );
  const notices = alerts.length + notes.length;
  const tones = [
    ...alerts.map((alert) => alert.tone ?? "info"),
    ...notes.map((note) => note.note.tone ?? "info"),
  ];
  const alertTone =
    tones.length === 0 ? undefined : mostUrgent(tones.map((tone) => ({ tone })));
  const AlertIcon = ALERT_ICON[alertTone ?? "info"];
  /* ONE stream, by time: what happened before what is the whole point of a history. The
     filter narrows the lists BEFORE they are merged, so the runs and the folds are those
     of what is shown. */
  const [filter, setFilter] = useState<StreamFilter>("all");
  const keptMessages =
    filter === "events"
      ? []
      : filter === "all"
        ? said
        : said.filter((message) => (filter === "notes") === (message.internal === true));
  const keptEvents = filter === "all" || filter === "events" ? logged : [];
  const kept: StreamItem<Message, ActivityEvent>[] = activityStream(
    keptMessages,
    keptEvents,
    {
      fold: foldEvents,
    },
  );
  const empty = said.length + logged.length === 0;
  const pages = usePagination(kept, { pageSize: 20 });
  const counts = {
    conversation: said.filter((one) => one.internal !== true).length,
    notes: said.filter((one) => one.internal === true).length,
    events: logged.length,
  };

  /* The notices, compact: the first three, the rest one press away. */
  const [allAlerts, setAllAlerts] = useState(false);
  const SHOWN = 3;

  /* A count with its shape and, for a screen reader, its word: «💬 1» is «Conversación 1». */
  const counted = (Icon: LucideIcon, count: number, word: string) => (
    <span className="inline-flex shrink-0 items-center gap-1 text-micro text-muted tabular-nums">
      <Icon className="size-3.5" strokeWidth={2} aria-hidden />
      {count}
      <span className="sr-only">{word}</span>
    </span>
  );

  /* ── Folded: a strip that still says how much there is ──────────── */
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        /* Named by what it shows — «Actividad, 2 avisos, 1 Conversación, 5 Historial» —
           so the counts are heard too; the tooltip says what pressing it does. */
        title={fillCopy(copy.activity.open, { label })}
        aria-expanded={false}
        data-activity="folded"
        className={mergeClasses(
          "flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-box border border-line bg-surface px-3 py-2.5 text-left transition-colors duration-(--duration-instant) hover:bg-ink/3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          /* Beside the sheet it folds to a slim column JOINED to it: the toggle on top
             where the eye starts, and under it the counts, stacked — nothing hidden
             silently. The sheet's own right edge is the hairline between the two. */
          auto &&
            "@beside/page:w-auto @beside/page:flex-col @beside/page:justify-start @beside/page:gap-3 @beside/page:px-2 @beside/page:py-3",
          auto && joined && "@beside/page:rounded-l-none @beside/page:border-l-0",
        )}
      >
        <span
          className={mergeClasses("hidden shrink-0 text-muted", auto && "@beside/page:block")}
        >
          <PanelRightOpen className="size-(--size-icon-md)" aria-hidden />
        </span>
        <ActivityIcon
          className={mergeClasses(
            "size-(--size-icon-md) shrink-0 text-muted",
            auto && "@beside/page:hidden",
          )}
          aria-hidden
        />
        <span
          className={mergeClasses(
            "min-w-0 truncate text-meta font-medium text-ink",
            auto && "@beside/page:sr-only",
          )}
        >
          {label}
        </span>
        {alertTone === undefined ? null : (
          <Tag tone={alertTone}>
            {/* In the slim column the word goes and the tone's SHAPE stays with the number —
                never the colour alone; a screen reader still hears «2 avisos». */}
            <span
              className={mergeClasses(
                "hidden items-center gap-1",
                auto && "@beside/page:inline-flex",
              )}
            >
              <AlertIcon className="size-3" strokeWidth={2.5} aria-hidden />
              {notices}
            </span>
            <span className={mergeClasses(auto && "@beside/page:sr-only")}>
              {fillCopy(notices === 1 ? copy.record.noticeOne : copy.record.noticeMany, {
                count: notices,
              })}
            </span>
          </Tag>
        )}
        {messages === undefined
          ? null
          : counted(MessageSquare, said.length, copy.activity.conversation)}
        {events === undefined ? null : counted(History, logged.length, copy.activity.history)}
        <span
          className={mergeClasses(
            "ml-auto shrink-0 text-muted",
            auto && "@beside/page:hidden",
          )}
        >
          <ChevronDown className="size-(--size-icon-md)" aria-hidden />
        </span>
      </button>
    );
  }

  return (
    <ChatScope value={scope}>
      <EditingScope>
        <section
          aria-labelledby={titleId}
          data-activity="open"
          className={mergeClasses(
            "flex w-full min-w-0 flex-col rounded-box border border-line bg-surface",
            /* Beside the sheet: its column, joined to it — the sheet's right edge is the line. */
            auto && "@beside/page:w-(--container-activity-fluid)",
            auto && joined && "@beside/page:rounded-l-none @beside/page:border-l-0",
          )}
        >
          <header className="flex min-w-0 items-center gap-2 border-b border-line py-2.5 pr-2 pl-3">
            <ActivityIcon className="size-(--size-icon-md) shrink-0 text-muted" aria-hidden />
            <h2 id={titleId} className="min-w-0 truncate text-meta font-semibold text-ink">
              {label}
            </h2>
            <span className="ml-auto flex shrink-0">
              {/* The fold says where the panel goes: up when it is below the sheet, to the
              right when it is beside it. One of the two is drawn, by the same query that
              placed the panel. */}
              <span className={mergeClasses("flex", auto && "@beside/page:hidden")}>
                <IconButton
                  icon={ChevronUp}
                  label={fillCopy(copy.activity.fold, { label })}
                  onClick={onToggle}
                />
              </span>
              {auto ? (
                <span className="hidden @beside/page:flex">
                  <IconButton
                    icon={PanelRightClose}
                    label={fillCopy(copy.activity.fold, { label })}
                    onClick={onToggle}
                  />
                </span>
              ) : null}
            </span>
          </header>

          {planned === undefined || planned.length === 0 ? null : (
            <PlannedSection plans={planned} now={now.getTime()} onDone={onPlanDone} />
          )}

          {notices === 0 ? null : (
            /* NOW, before what happened. The rail's indicator sends the focus here, so it is
           focusable without being a tab stop. */
            <section
              id={alertsId}
              tabIndex={-1}
              aria-label={copy.activity.alerts}
              data-activity-alerts=""
              className="flex min-w-0 scroll-mt-(--size-appbar) flex-col gap-3 border-b border-line px-3 py-4 outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              <h3 className="flex items-center gap-2 px-1 text-micro font-medium text-muted">
                {copy.activity.alerts}
                <Tag tone={alertTone ?? "info"}>{notices}</Tag>
              </h3>
              {(() => {
                const rows: { key: string; node: ReactNode }[] = [
                  ...alerts.map(({ children, ...alert }, index) => ({
                    key: `a${index}`,
                    node: (
                      <Callout {...alert} dismissLabel={copy.shell.closeNotice}>
                        {children}
                      </Callout>
                    ),
                  })),
                  ...notes.map((entry) => ({
                    key: entry.id,
                    node: (
                      <ul className="-mx-1 flex min-w-0 flex-col">
                        <NoteLine entry={entry} />
                      </ul>
                    ),
                  })),
                ];
                const shown = allAlerts ? rows : rows.slice(0, SHOWN);
                return (
                  <>
                    {shown.map((row) => (
                      <Fragment key={row.key}>{row.node}</Fragment>
                    ))}
                    {rows.length <= SHOWN ? null : (
                      <button
                        type="button"
                        aria-expanded={allAlerts}
                        onClick={() => setAllAlerts(!allAlerts)}
                        className="self-start rounded-control px-1 text-micro font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        {allAlerts
                          ? copy.activity.fewerAlerts
                          : fillCopy(copy.activity.moreAlerts, {
                              count: rows.length - SHOWN,
                            })}
                      </button>
                    )}
                  </>
                );
              })()}
            </section>
          )}

          {pinned.length === 0 ? null : (
            <PinnedSection
              messages={pinned}
              renderMessage={(message) => (
                <ActivityMessage message={message} first extra={undefined} />
              )}
            />
          )}

          {/* WHAT HAPPENED — always in sight: it is what everybody comes to read. */}
          <section
            aria-label={copy.activity.viewTimeline}
            className="flex min-w-0 flex-col gap-4 px-3 py-4"
          >
            <h3 className="px-1 text-micro font-medium text-muted">
              {copy.activity.viewTimeline}
            </h3>
            {/* Writing heads the history: it is the thing you came to do; reading is next. */}
            {composer}
            {empty ? null : (
              <StreamFilters
                filter={filter}
                onFilter={setFilter}
                counts={counts}
                hasMessages={messages !== undefined}
                hasEvents={events !== undefined}
              />
            )}
            {empty ? (
              <p className="px-1 text-meta text-muted">
                {messages === undefined
                  ? copy.activity.emptyEvents
                  : copy.activity.emptyMessages}
              </p>
            ) : kept.length === 0 ? (
              <p className="px-1 text-meta text-muted">{copy.activity.emptyFilter}</p>
            ) : (
              <>
                <ol
                  aria-label={copy.activity.viewTimeline}
                  className="-mx-1 flex min-w-0 flex-col"
                >
                  {pages.pageItems.map((entry, index) => {
                    const day = dayKey(new Date(entry.at));
                    const before = pages.pageItems[index - 1];
                    const newDay =
                      before === undefined || dayKey(new Date(before.at)) !== day;
                    return (
                      <Fragment key={entry.id}>
                        {newDay ? (
                          /* The day: a quiet rule with its name, so «what happened on the 13th»
                         is found by scanning, not by reading every date. */
                          <li
                            aria-hidden
                            className="flex items-center gap-2 px-1 pt-3 pb-2 text-micro font-medium text-muted first:pt-0"
                          >
                            <span className="first-letter:uppercase">
                              {dayLabel(
                                new Date(entry.at),
                                now,
                                {
                                  today: copy.activity.today,
                                  yesterday: copy.activity.yesterday,
                                },
                                copy.locale,
                              )}
                            </span>
                            <span className="h-px flex-1 bg-line" />
                          </li>
                        ) : null}
                        {entry.kind === "message" ? (
                          <li className="min-w-0 px-1">
                            <ActivityMessage
                              message={entry.message}
                              first={entry.first || newDay}
                              extra={actions?.(entry.message)}
                              thread={threadOf?.(entry.message)}
                            />
                          </li>
                        ) : entry.kind === "fold" ? (
                          <FoldEntry by={entry.by} events={entry.events} at={entry.at} />
                        ) : (
                          <EventEntry event={entry.event} />
                        )}
                      </Fragment>
                    );
                  })}
                </ol>
                {kept.length <= 20 ? null : <Pagination {...pages.bridge} />}
              </>
            )}
          </section>
        </section>
      </EditingScope>
    </ChatScope>
  );
}

/** Whether a standalone activity panel is open. Inside a `Record`, `Record.Activity`
 *  keeps this state itself (open by default: on a big screen you see what the record has). */
export function useActivity(initial = true) {
  const [open, setOpen] = useState(initial);
  return {
    open,
    toggle: () => setOpen((current) => !current),
    /** Open it without closing it if it already was. */
    show: () => setOpen(true),
  };
}
