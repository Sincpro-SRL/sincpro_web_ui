"use client";

import {
  type ApprovalBlock,
  BLOCK_ACTION,
  type BlockAction,
  type BlockField,
  blockKey,
  type EventBlock,
  type LinkBlock,
  type MessageBlock,
  type RecordBlock,
} from "@sincpro/web-ui/components/chat/blocks";
import { type BlockRendererProps, useChat } from "@sincpro/web-ui/components/chat/context";
import { type AnyMessage, instant } from "@sincpro/web-ui/components/chat/model";
import { TemplateCard } from "@sincpro/web-ui/components/chat/TemplateCard";
import { VideoClip } from "@sincpro/web-ui/components/chat/VideoClip";
import { VoiceNote } from "@sincpro/web-ui/components/chat/VoiceNote";
import { useBusy } from "@sincpro/web-ui/foundations/busy";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { dateTimeFormat } from "@sincpro/web-ui/foundations/formatters";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { buttonClasses } from "@sincpro/web-ui/primitives/button/classes";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";
import { UserStack } from "@sincpro/web-ui/primitives/value/Person";
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Video,
  X,
  XCircle,
} from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE BLOCKS, DRAWN — each kind of `MessageBlock` as a card in the message.
 *
 *  Context: the cards share one look — a quiet surface inside the bubble, the
 *  title in ink, the facts small, the buttons at the foot — so a message with a
 *  record, an approval and a meeting reads as one message, not three widgets.
 *  The buttons are never the gold (PRINCIPLES §2: one main action per screen,
 *  and a thread can hold fifty messages): `strong` is outlined, `quiet` is ghost.
 *
 *  ── A press is said until it is answered ────────────────────────────
 *
 *  `onAction` may return a promise: the button turns busy and keeps the focus
 *  until it settles, so «Aprobar» pressed twice is not two approvals. The block's
 *  next state («Aprobado por Ana») is the application's: it writes it on the
 *  message, and the block draws what it is told.
 *
 *  ── The registry first ──────────────────────────────────────────────
 *
 *  A renderer the application registered for a kind (or for a custom `type`)
 *  draws instead of the built-in one. A custom block nobody draws shows its
 *  `fallback`, or nothing — an old client never breaks on a new block.
 * ==================================================================== */

/* A card of its own under the message: as wide as a reading line, the paper of the thread.
   Its state, when it has one that matters (a debt, a pending approval, a live meeting), is a
   stripe on its leading edge — seen while scrolling, before the card is read — and always
   said again in words inside it, never by the colour alone. */
const CARD =
  "flex w-full max-w-(--container-short) min-w-0 flex-col gap-2.5 rounded-box border border-line bg-surface p-3";

const STRIPE: Record<Tone, string> = {
  neutral: "",
  info: "border-l-4 border-l-info",
  good: "border-l-4 border-l-good",
  warn: "border-l-4 border-l-warn",
  bad: "border-l-4 border-l-bad",
  accent: "border-l-4 border-l-accent",
};

function Fields({ fields }: { fields: readonly BlockField[] }) {
  if (fields.length === 0) return null;
  return (
    <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-1.5">
      {fields.map((field) => (
        <div key={field.label} className="flex min-w-0 flex-col">
          <dt className="truncate text-micro text-muted">{field.label}</dt>
          <dd className="truncate text-meta text-ink tabular-nums">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A block's buttons. Each keeps its own busy state while `act` runs. */
export function BlockButtons({
  actions,
  act,
}: {
  actions: readonly BlockAction[];
  act: (action: BlockAction) => Promise<void>;
}) {
  const { has } = useChat();
  const { isBusy, busyWith, run } = useBusy<string>();
  if (actions.length === 0) return null;
  const press = (action: BlockAction) => void run(() => act(action), action.id);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {actions.map((action) => {
        const role = action.emphasis === "quiet" ? "ghost" : "secondary";
        if (action.href !== undefined) {
          return (
            <a
              key={action.id}
              href={action.href}
              target="_blank"
              rel="noreferrer"
              onClick={() => void act(action)}
              className={mergeClasses(
                buttonClasses(role, "sm", "canvas", action.danger === true),
                "gap-1.5",
              )}
            >
              {action.icon === undefined ? (
                <ExternalLink className="size-3.5" aria-hidden />
              ) : (
                <action.icon className="size-3.5" aria-hidden />
              )}
              {action.label}
            </a>
          );
        }
        /* Without `onAction` nobody answers: the button would do nothing. Read only. */
        if (!has.onAction) return null;
        /* A chosen answer («Voy») reads chosen: tinted, with its ✓ — not one more grey button. */
        if (action.pressed === true) {
          return (
            <button
              key={action.id}
              type="button"
              aria-pressed
              disabled={isBusy}
              onClick={() => press(action)}
              className={mergeClasses(
                buttonClasses("secondary", "sm", "canvas", false),
                "gap-1.5 border-primary/40 bg-primary/10 text-primary hover:bg-primary/14",
              )}
            >
              <Check className="size-3.5" aria-hidden />
              {action.label}
            </button>
          );
        }
        return (
          <Button
            key={action.id}
            role={role}
            size="sm"
            icon={action.icon}
            destructive={action.danger === true}
            busy={busyWith === action.id}
            aria-pressed={action.pressed}
            onClick={() => press(action)}
          >
            {action.label}
          </Button>
        );
      })}
    </div>
  );
}

function RecordCard({ block, act }: { block: RecordBlock; act: BlockRendererProps["act"] }) {
  const copy = useUiCopy();
  const { has } = useChat();
  const opens = block.open !== false && has.onAction;
  return (
    <div
      data-ui="chat.block"
      data-kind="record"
      className={mergeClasses(CARD, STRIPE[block.status?.tone ?? "neutral"])}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          {opens ? (
            <button
              type="button"
              onClick={() => void act({ id: BLOCK_ACTION.open, label: block.title })}
              aria-label={fillCopy(copy.chat.openRecord, { title: block.title })}
              className="truncate rounded-control text-left text-meta font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {block.title}
            </button>
          ) : (
            <span className="truncate text-meta font-semibold text-ink">{block.title}</span>
          )}
          {block.subtitle === undefined ? null : (
            <span className="truncate text-micro text-muted">{block.subtitle}</span>
          )}
        </div>
        {block.status === undefined ? null : (
          <Tag tone={block.status.tone ?? "neutral"}>{block.status.label}</Tag>
        )}
      </div>
      {block.fields === undefined ? null : <Fields fields={block.fields} />}
      {block.actions === undefined ? null : (
        <BlockButtons actions={block.actions} act={act} />
      )}
    </div>
  );
}

function ApprovalCard({
  block,
  act,
}: {
  block: ApprovalBlock;
  act: BlockRendererProps["act"];
}) {
  const copy = useUiCopy();
  const actions: readonly BlockAction[] = block.actions ?? [
    { id: BLOCK_ACTION.approve, label: copy.chat.approve, icon: Check },
    {
      id: BLOCK_ACTION.reject,
      label: copy.chat.reject,
      icon: X,
      emphasis: "quiet",
      danger: true,
    },
  ];
  const state: Record<
    ApprovalBlock["state"],
    { tone: "warn" | "good" | "bad"; word: string; icon: ReactNode }
  > = {
    pending: {
      tone: "warn",
      word: copy.chat.approvalPending,
      icon: <Clock className="size-3" aria-hidden />,
    },
    approved: {
      tone: "good",
      word:
        block.decidedBy === undefined
          ? copy.chat.approved
          : fillCopy(copy.chat.approvedBy, { name: block.decidedBy }),
      icon: <CheckCircle2 className="size-3" aria-hidden />,
    },
    rejected: {
      tone: "bad",
      word:
        block.decidedBy === undefined
          ? copy.chat.rejected
          : fillCopy(copy.chat.rejectedBy, { name: block.decidedBy }),
      icon: <XCircle className="size-3" aria-hidden />,
    },
  };
  const now = state[block.state];
  return (
    <div
      data-ui="chat.block"
      data-kind="approval"
      data-state={block.state}
      className={mergeClasses(
        CARD,
        STRIPE[
          block.state === "approved" ? "good" : block.state === "rejected" ? "bad" : "warn"
        ],
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-meta font-semibold text-ink">{block.title}</span>
        {block.detail === undefined ? null : (
          <span className="text-micro whitespace-pre-line text-muted">{block.detail}</span>
        )}
      </div>
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <Tag tone={now.tone}>
          <span className="inline-flex items-center gap-1">
            {now.icon}
            {now.word}
          </span>
        </Tag>
        {block.decidedAt === undefined ? null : (
          <span className="text-micro text-muted">
            <DateValue when={block.decidedAt} format="exact" />
          </span>
        )}
      </span>
      {block.state === "pending" ? <BlockButtons actions={actions} act={act} /> : null}
    </div>
  );
}

function EventCard({ block, act }: { block: EventBlock; act: BlockRendererProps["act"] }) {
  const copy = useUiCopy();
  const { has } = useChat();
  const start = new Date(instant(block.start));
  const end = block.end === undefined ? undefined : new Date(instant(block.end));
  const time = dateTimeFormat(copy.locale, { hour: "2-digit", minute: "2-digit" });
  const when = block.allDay
    ? copy.chat.allDay
    : end === undefined
      ? time.format(start)
      : `${time.format(start)} – ${time.format(end)}`;
  const state = block.state ?? "upcoming";
  const open = state === "upcoming" || state === "live";
  const actions: BlockAction[] = [
    ...(block.actions ?? []),
    ...(block.actions === undefined && open && block.link !== undefined
      ? [{ id: BLOCK_ACTION.join, label: copy.chat.join, href: block.link, icon: Video }]
      : []),
    ...(block.actions === undefined && state === "upcoming" && has.onAction
      ? [
          {
            id: BLOCK_ACTION.going,
            label: copy.chat.going,
            icon: Check,
            pressed: block.response === "yes",
            emphasis: block.response === "yes" ? ("strong" as const) : ("quiet" as const),
          },
          {
            id: BLOCK_ACTION.notGoing,
            label: copy.chat.notGoing,
            icon: X,
            pressed: block.response === "no",
            emphasis: "quiet" as const,
          },
        ]
      : []),
  ];
  return (
    <div
      data-ui="chat.block"
      data-kind="event"
      data-state={state}
      className={mergeClasses(
        CARD,
        STRIPE[state === "live" ? "good" : state === "cancelled" ? "bad" : "neutral"],
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className="flex w-11 shrink-0 flex-col items-center rounded-control border border-line bg-ground py-1"
        >
          <span className="text-micro text-muted uppercase">
            {dateTimeFormat(copy.locale, { month: "short" }).format(start)}
          </span>
          <span className="text-lead leading-none font-semibold text-ink tabular-nums">
            {start.getDate()}
          </span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-start gap-2">
            <span
              className={mergeClasses(
                "line-clamp-2 text-meta font-semibold text-ink",
                state === "cancelled" && "line-through",
              )}
            >
              {block.title}
            </span>
            {state === "live" ? <Tag tone="good">{copy.chat.live}</Tag> : null}
            {state === "ended" ? <Tag>{copy.chat.ended}</Tag> : null}
            {state === "cancelled" ? <Tag tone="bad">{copy.chat.cancelled}</Tag> : null}
          </span>
          <span className="text-micro text-muted">
            <time dateTime={start.toISOString()}>
              {dateTimeFormat(copy.locale, {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(start)}
            </time>
            {" · "}
            {when}
          </span>
          {block.place === undefined ? null : (
            <span className="inline-flex min-w-0 items-center gap-1 text-micro text-muted">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{block.place}</span>
            </span>
          )}
          {/* Who goes, under where: the title keeps the whole width above. */}
          {block.attendees === undefined || block.attendees.length === 0 ? null : (
            <span className="mt-1">
              <UserStack names={block.attendees} size="sm" max={4} />
            </span>
          )}
        </div>
      </div>
      <BlockButtons actions={actions} act={act} />
    </div>
  );
}

function LinkCard({ block }: { block: LinkBlock }) {
  return (
    <a
      data-ui="chat.block"
      data-kind="link"
      href={block.url}
      target="_blank"
      rel="noreferrer"
      className="flex min-w-0 overflow-clip rounded-control border border-line bg-surface hover:bg-ink/3 focus-visible:outline-2 focus-visible:outline-primary"
    >
      {block.image === undefined ? null : (
        <img src={block.image} alt="" loading="lazy" className="w-24 shrink-0 object-cover" />
      )}
      <span className="flex min-w-0 flex-col gap-0.5 p-3">
        <span className="truncate text-micro text-muted">
          {block.site ?? safeHost(block.url)}
        </span>
        <span className="line-clamp-2 text-meta font-semibold text-primary">
          {block.title ?? block.url}
        </span>
        {block.description === undefined ? null : (
          <span className="line-clamp-2 text-micro text-muted">{block.description}</span>
        )}
      </span>
    </a>
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** One block, drawn by the registry or the kit. */
export function MessageBlockView({
  block,
  message,
}: {
  block: MessageBlock;
  message: AnyMessage;
}) {
  const { blocks, call, has } = useChat();
  const act = async (action: BlockAction) => {
    await call.onAction({ message, block, action });
  };
  const own = blocks[block.kind === "custom" ? block.type : block.kind];
  if (own !== undefined) {
    const Own = own;
    return <Own block={block} message={message} act={act} />;
  }
  switch (block.kind) {
    case "template":
      /* Without `onAction` the replies have nobody to answer: drawn, inert. Links still go. */
      return <TemplateCard block={block} act={has.onAction ? act : undefined} />;
    case "record":
      return <RecordCard block={block} act={act} />;
    case "approval":
      return <ApprovalCard block={block} act={act} />;
    case "event":
      return <EventCard block={block} act={act} />;
    case "link":
      return <LinkCard block={block} />;
    case "actions":
      return <BlockButtons actions={block.actions} act={act} />;
    case "fields":
      return (
        <div data-ui="chat.block" data-kind="fields" className={CARD}>
          {block.title === undefined ? null : (
            <span className="text-meta font-semibold text-ink">{block.title}</span>
          )}
          <Fields fields={block.fields} />
        </div>
      );
    case "audio":
      return (
        <VoiceNote
          src={block.src}
          duration={block.duration}
          peaks={block.peaks}
          transcript={block.transcript}
          transcriptBy={block.transcriptBy}
          name={block.name}
        />
      );
    case "video":
      return (
        <VideoClip
          src={block.src}
          url={block.url}
          poster={block.poster}
          title={block.title}
          duration={block.duration}
        />
      );
    case "custom":
      return block.fallback === undefined ? null : (
        <p className="text-meta text-muted italic">{block.fallback}</p>
      );
  }
}

/** Every block of a message, in order. */
export function MessageBlocks({ message }: { message: AnyMessage }) {
  if (message.blocks === undefined || message.blocks.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {message.blocks.map((block, index) => (
        <MessageBlockView key={blockKey(block, index)} block={block} message={message} />
      ))}
    </div>
  );
}
