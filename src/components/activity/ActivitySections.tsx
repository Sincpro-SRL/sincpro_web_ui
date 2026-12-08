"use client";

import type { Message } from "@sincpro/web-ui/components/activity/Messages";
import { instant, replyExcerpt } from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";
import type { LucideIcon } from "lucide-react";
import { CalendarClock, Check, ChevronRight, Pin } from "lucide-react";
import { type ReactNode, useState } from "react";

/* The parts of the record's activity that only some records have — what is planned, what
   is pinned. `Activity` reaches them with `lazy(import())`: a record without plans or pins
   never loads them, and one with them draws them a moment after the panel. */

/**
 * Something planned on the record and not done yet: «Llamar al cliente», due Thursday, Ana's.
 * Odoo's scheduled activity, without its model: the application keeps the list and closes
 * each one with `onPlanDone`.
 */
export type ActivityPlan = {
  id: string;
  /** What is to be done, in the imperative: «Llamar al cliente». */
  label: ReactNode;
  /** When it is due. Past = overdue, said in words and colour. */
  due: Date | string | number;
  /** Who has to do it. */
  assignee?: string;
  /** The kind's icon — a call, a meeting, an email. The calendar by default. */
  icon?: LucideIcon;
  /** What goes with it, under the label. */
  note?: ReactNode;
};

const PLAN_NODE: Record<"bad" | "warn" | "info", string> = {
  bad: "bg-bad/12 text-bad",
  warn: "bg-warn/18 text-warn",
  info: "bg-info/15 text-info",
};

function PlanNode({ icon: Icon, tone }: { icon: LucideIcon; tone: "bad" | "warn" | "info" }) {
  return (
    <span
      className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-pill ring-2 ring-surface ${PLAN_NODE[tone]}`}
    >
      <Icon className="size-3" strokeWidth={2.5} aria-hidden />
    </span>
  );
}

/** Midnight of the day an instant falls on, here. */
function startOfDay(time: number): number {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** One plan: what, when — overdue in words, not only in red — whose, and its «hecha». */
function PlanLine({
  plan,
  now,
  onDone,
}: {
  plan: ActivityPlan;
  now: number;
  onDone: ((plan: ActivityPlan) => void | Promise<unknown>) | undefined;
}) {
  const copy = useUiCopy();
  const [busy, setBusy] = useState(false);
  const due = instant(plan.due);
  const today = startOfDay(now);
  const overdue = due < today;
  const isToday = !overdue && startOfDay(due) === today;
  const tone = overdue ? ("bad" as const) : isToday ? ("warn" as const) : ("info" as const);

  async function done() {
    if (onDone === undefined || busy) return;
    setBusy(true);
    try {
      await onDone(plan);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li
      data-plan={overdue ? "overdue" : isToday ? "today" : "later"}
      className="flex min-w-0 items-start gap-2.5 rounded-control px-2 py-2"
    >
      <PlanNode icon={plan.icon ?? CalendarClock} tone={tone} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-2 text-meta text-ink">{plan.label}</span>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-micro text-muted">
          {overdue ? (
            <span className="font-medium text-bad">{copy.activity.overdue}</span>
          ) : isToday ? (
            <span className="font-medium text-warn">{copy.activity.dueToday}</span>
          ) : null}
          {overdue || isToday ? <span aria-hidden>·</span> : null}
          <DateValue when={new Date(due)} format="relative" />
          {plan.assignee === undefined ? null : (
            <>
              <span aria-hidden>·</span>
              <span className="truncate font-medium text-ink">{plan.assignee}</span>
            </>
          )}
        </span>
        {plan.note === undefined ? null : (
          <span className="min-w-0 text-micro text-muted">{plan.note}</span>
        )}
      </span>
      {onDone === undefined ? null : (
        <IconButton
          icon={Check}
          label={copy.activity.markDone}
          busy={busy}
          onClick={() => void done()}
        />
      )}
    </li>
  );
}

/** WHAT IS NEXT, above what happened: the plans, the overdue first. */
export function PlannedSection({
  plans,
  now,
  onDone,
}: {
  plans: readonly ActivityPlan[];
  now: number;
  onDone: ((plan: ActivityPlan) => void | Promise<unknown>) | undefined;
}) {
  const copy = useUiCopy();
  const sorted = [...plans].sort((x, y) => instant(x.due) - instant(y.due));
  const late = sorted.filter((plan) => instant(plan.due) < startOfDay(now)).length;
  return (
    <section
      aria-label={copy.activity.planned}
      data-activity-planned=""
      className="flex min-w-0 flex-col gap-2 border-b border-line px-3 py-4"
    >
      <h3 className="flex items-center gap-2 px-1 text-micro font-medium text-muted">
        {copy.activity.planned}
        <Tag tone={late > 0 ? "bad" : "info"}>{plans.length}</Tag>
      </h3>
      <ul className="-mx-1 flex min-w-0 flex-col">
        {sorted.map((plan) => (
          <PlanLine key={plan.id} plan={plan} now={now} onDone={onDone} />
        ))}
      </ul>
    </section>
  );
}

/** THE PINNED: one line each — who and the first words — that opens to the message. */
export function PinnedSection({
  messages,
  renderMessage,
}: {
  messages: readonly Message[];
  /** The message, drawn as the panel draws it, under its opened line. */
  renderMessage: (message: Message) => ReactNode;
}) {
  const copy = useUiCopy();
  const [shown, setShown] = useState<string | null>(null);
  return (
    <section
      aria-label={copy.activity.pinned}
      data-activity-pinned=""
      className="flex min-w-0 flex-col gap-1 border-b border-line px-3 py-3"
    >
      <h3 className="flex items-center gap-2 px-1 text-micro font-medium text-muted">
        <Pin className="size-3" strokeWidth={2.5} aria-hidden />
        {copy.activity.pinned}
        <Tag>{messages.length}</Tag>
      </h3>
      <ul className="-mx-1 flex min-w-0 flex-col">
        {messages.map((message) => {
          const open = shown === message.id;
          return (
            <li key={message.id} className="min-w-0">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setShown(open ? null : message.id)}
                className="flex w-full min-w-0 cursor-pointer items-baseline gap-2 rounded-control px-2 py-1.5 text-left transition-colors duration-(--duration-instant) hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
              >
                <span className="shrink-0 text-meta font-semibold text-ink">
                  {message.author}
                </span>
                <span className="min-w-0 flex-1 truncate text-meta text-muted">
                  {replyExcerpt(message.body, message.format)}
                </span>
                <ChevronRight
                  className={`size-3.5 shrink-0 self-center text-muted transition-transform duration-(--duration-instant) ${
                    open ? "rotate-90" : ""
                  }`}
                  strokeWidth={2.5}
                  aria-hidden
                />
              </button>
              {open ? <div className="px-1 pb-2">{renderMessage(message)}</div> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
