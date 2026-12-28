"use client";

import { allocatedTotal } from "@sincpro/web-ui/components/allocation/spread";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { ArrowDown, ArrowRight, ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One document of a settlement: a payment, or a due it pays. */
export type SettlementDocument = {
  id: string;
  /** Its name, as people say it: «Noviembre de 2026», «Pago N.º 0010». */
  label: string;
  /** What helps to tell it apart: how it was paid, when it was due. */
  detail?: ReactNode;
  /** What it gives, on the paying side; what it takes, on the paid one. A decimal written as
   *  text — «25.00», as a service sends it — is read as it is. */
  amount: number | string;
  state?: { label: string; tone?: Tone };
  icon?: LucideIcon;
  /** Opens it. The one being read (`current`) is never a button. */
  onOpen?: () => void;
};

/** One of the two sides. */
export type SettlementSide = {
  /** What they are: «Pago», «Cuotas que paga». */
  title: string;
  documents: readonly SettlementDocument[];
  /** What to say when there is none: «Todavía no tiene un pago». */
  empty?: string;
  /** How many there are, when `documents` is only a page of them: the rest is said, and nothing is
   *  worked out from a part. */
  count?: number;
  /** What all of them add up to, as the service says it: with it a page of documents has its
   *  total and its balance too. */
  total?: number | string;
};

export type SettlementProps = {
  /** What pays: one payment, or the several that closed one invoice. */
  from: SettlementSide;
  /** What is paid. */
  to: SettlementSide;
  /** The document this is being read from, on either side: it is marked, not opened. */
  current?: string;
  /** How the amounts are written: `{ style: "currency", currency: "BOB" }`, or the application's own
   *  way of writing money. */
  format?: Intl.NumberFormatOptions | ((amount: number) => string);
};

/**
 * What pays and what it pays, in one picture that is the same from both ends.
 *
 *     <Settlement
 *       from={{ title: "Pago", documents: [payment] }}
 *       to={{ title: "Cuotas que paga", documents: dues }}
 *       current={due.id}
 *       format={{ style: "currency", currency: "BOB" }}
 *     />
 *
 * Context: a payment showed its dues as a table with columns to choose and two ways to draw one
 * row; a due showed its payment as a second record inside the first, with that same table again.
 * Two screens said one fact in two ways and neither said it: THIS paid THAT. Here the payment is
 * always first, an arrow, and what it pays; `current` marks where the reader is standing, so
 * going from one to the other changes the mark and not the drawing.
 *
 * What does not match is said and never hidden: a payment that gives more than its documents take
 * has some left, and one that gives less leaves some to pay. When both sides are the same amount,
 * the picture already says it and there is no sum to read.
 *
 * On a phone the sides go one under the other and each document is a row the thumb can press; from
 * `lg` of its OWN width they stand side by side.
 */
export function Settlement({ from, to, current, format }: SettlementProps) {
  const copy = useUiCopy();
  const words = copy.settlement;
  const write =
    typeof format === "function"
      ? format
      : numberFormat(copy.locale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
          ...format,
        }).format;
  const given = sumOf(from);
  const taken = sumOf(to);
  const known = given !== undefined && taken !== undefined;
  const difference = known
    ? totalOf([
        { id: "given", label: "", amount: given },
        { id: "taken", label: "", amount: -taken },
      ])
    : 0;
  /* One column for every amount of the picture: the way in takes its place on all the rows, or
     on none. */
  const opens = [...from.documents, ...to.documents].some(
    (document) => document.id !== current && document.onOpen !== undefined,
  );
  const settled = known && from.documents.length > 0 && to.documents.length > 0;
  return (
    <div
      role="group"
      aria-label={`${from.title} → ${to.title}`}
      data-ui="settlement"
      data-balance={
        !settled ? "open" : difference === 0 ? "even" : difference > 0 ? "left" : "due"
      }
      className="@container/settlement min-w-0"
    >
      <div className="flex min-w-0 flex-col gap-2 @lg/settlement:flex-row @lg/settlement:items-stretch @lg/settlement:gap-4">
        <Side side={from} name="from" current={current} write={write} opens={opens}>
          {from.documents.length < 2 || given === undefined ? null : (
            <Foot label={words.total} value={write(given)} opens={opens} />
          )}
        </Side>
        <span
          aria-hidden
          className="flex shrink-0 items-center justify-center text-muted @lg/settlement:pt-6"
        >
          <ArrowDown
            className="size-(--size-icon-lg) @lg/settlement:hidden"
            strokeWidth={2}
          />
          <ArrowRight
            className="hidden size-(--size-icon-lg) @lg/settlement:block"
            strokeWidth={2}
          />
        </span>
        <Side side={to} name="to" current={current} write={write} opens={opens}>
          {to.documents.length < 2 || taken === undefined ? null : (
            <Foot label={words.total} value={write(taken)} opens={opens} />
          )}
          {!settled || difference === 0 ? null : (
            <Foot
              label={difference > 0 ? words.left : words.due}
              value={write(Math.abs(difference))}
              opens={opens}
              warn
            />
          )}
        </Side>
      </div>
    </div>
  );
}

function Side({
  side,
  name,
  current,
  write,
  opens,
  children,
}: {
  side: SettlementSide;
  name: "from" | "to";
  current: string | undefined;
  write: (amount: number) => string;
  opens: boolean;
  children?: ReactNode;
}) {
  const words = useUiCopy().settlement;
  const unseen = unseenOf(side);
  return (
    <div
      role="group"
      aria-label={side.title}
      data-ui={`settlement.${name}`}
      className={`flex min-w-0 flex-col gap-1.5 @lg/settlement:flex-1`}
    >
      <h4 className="text-micro font-medium text-muted">{side.title}</h4>
      {side.documents.length === 0 ? (
        <p className="rounded-ui-card border border-dashed border-line-strong px-3 py-3 text-meta text-muted">
          {side.empty}
        </p>
      ) : (
        <div className="overflow-clip rounded-ui-card border border-ui-card-border bg-ui-card">
          <ul className="flex flex-col divide-y divide-line">
            {side.documents.map((document) => (
              <li key={document.id}>
                <Row
                  document={document}
                  here={document.id === current}
                  write={write}
                  chevron={opens}
                />
              </li>
            ))}
          </ul>
          {unseen === 0 ? null : (
            <p
              data-ui="settlement.more"
              className="border-t border-line px-3 py-2 text-meta text-muted"
            >
              {words.more.replace("{count}", String(unseen))}
            </p>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

const ROW = "flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left";

function Row({
  document,
  here,
  write,
  chevron,
}: {
  document: SettlementDocument;
  here: boolean;
  write: (amount: number) => string;
  /** Some row of the picture opens: this one keeps the place of the mark. */
  chevron: boolean;
}) {
  const words = useUiCopy().settlement;
  const Icon = document.icon;
  const opens = !here && document.onOpen !== undefined;
  const content = (
    <>
      {Icon === undefined ? null : (
        <span
          aria-hidden
          /* Where a side is narrow — a phone, two sides in a record's column — the name keeps the
             width: the side already says what each one is. */
          className={`hidden size-(--size-control-md) shrink-0 place-items-center @sm/settlement:grid @lg/settlement:hidden @3xl/settlement:grid rounded-control ${here ? "bg-primary/10 text-primary" : "bg-ink/5 text-muted"}`}
        >
          <Icon className="size-(--size-icon-md)" strokeWidth={2} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={`text-meta wrap-anywhere ${here ? "font-semibold text-ink" : opens ? "font-medium text-primary" : "font-medium text-ink"}`}
        >
          {document.label}
        </span>
        {here ? (
          <span className="text-micro font-medium text-primary">{words.here}</span>
        ) : null}
        {document.detail === undefined ? null : (
          <span className="text-micro text-muted">{document.detail}</span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-meta font-semibold text-ink tabular-nums">
          {write(Number(document.amount))}
        </span>
        {document.state === undefined ? null : (
          <Tag tone={document.state.tone}>{document.state.label}</Tag>
        )}
      </span>
      {chevron ? (
        <ChevronRight
          aria-hidden
          strokeWidth={2}
          className={`size-(--size-icon-md) shrink-0 text-muted ${opens ? "" : "invisible"}`}
        />
      ) : null}
    </>
  );
  if (!opens)
    return (
      <div
        data-ui="settlement.document"
        data-key={document.id}
        aria-current={here ? "true" : undefined}
        className={`${ROW} ${here ? "bg-primary/5" : ""}`}
      >
        {content}
      </div>
    );
  return (
    <button
      type="button"
      data-ui="settlement.document"
      data-key={document.id}
      onClick={document.onOpen}
      className={`${ROW} cursor-pointer transition-colors duration-(--duration-instant) hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
    >
      {content}
    </button>
  );
}

/** A sum under the documents, its figure in their column. */
function Foot({
  label,
  value,
  opens,
  warn = false,
}: {
  label: string;
  value: string;
  opens: boolean;
  warn?: boolean;
}) {
  return (
    <p
      data-ui="settlement.sum"
      className={`flex items-baseline justify-between gap-3 border-t border-line-strong py-2 pl-3 text-meta ${opens ? "pr-10" : "pr-3"}`}
    >
      <span className={warn ? "font-medium text-warn" : "text-muted"}>{label}</span>
      <span className={`font-semibold tabular-nums ${warn ? "text-warn" : "text-ink"}`}>
        {value}
      </span>
    </p>
  );
}

/** How many of a side are not in hand: what a page of them leaves out. */
function unseenOf(side: SettlementSide): number {
  return Math.max(0, (side.count ?? 0) - side.documents.length);
}

/** What a side adds up to: what the service says, else its documents'. Unknown when only a page of
 *  them is here: fifty months out of sixty are not what the payment paid. */
function sumOf(side: SettlementSide): number | undefined {
  if (side.total !== undefined) return Number(side.total);
  return unseenOf(side) > 0 ? undefined : totalOf(side.documents);
}

/** Added in whole cents: 0.1 + 0.2 is not 0.3 for a computer. */
function totalOf(documents: readonly SettlementDocument[]): number {
  return allocatedTotal(
    Object.fromEntries(documents.map((document) => [document.id, Number(document.amount)])),
  );
}
