import type { Tone } from "@sincpro/web-ui/foundations/types";
import { CircleCheck, CircleX, Clock, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The seal of each tone: the mark on its own wash. The word beside it stays ink, so it reads at
 *  4.5:1 whatever the tone, and is what says the state: the colour only helps. */
const SEAL: Record<Tone, { icon: LucideIcon; seal: string; edge: string }> = {
  neutral: { icon: Info, seal: "bg-ink/6 text-muted", edge: "border-line" },
  info: { icon: Info, seal: "bg-info/10 text-info", edge: "border-info/30" },
  good: { icon: CircleCheck, seal: "bg-good/10 text-good", edge: "border-good/30" },
  warn: { icon: Clock, seal: "bg-warn/12 text-warn", edge: "border-warn/35" },
  bad: { icon: CircleX, seal: "bg-bad/10 text-bad", edge: "border-bad/30" },
  accent: { icon: Info, seal: "bg-accent/20 text-ink", edge: "border-line-strong" },
};

export type StatusCardFact = { label: string; value: ReactNode };

export type StatusCardProps = {
  /** The state, in the word people use: «Aprobado». */
  label: string;
  /** What it is the state OF, when the place does not say it: «Verificación». */
  title?: string;
  /** What the state means for whoever reads it: good, waiting, wrong. */
  tone?: Tone;
  /** Its mark. By default its tone's: a check, a clock, a cross. */
  icon?: LucideIcon;
  /** Who put it there, and when — «Ana Gutiérrez», «27/12/2026 11:45». */
  by?: ReactNode;
  at?: ReactNode;
  /** The sentence that matters in this state: why it was rejected, who it waits for. */
  detail?: ReactNode;
  /** The figure it is about, at the end: the amount approved. */
  figure?: ReactNode;
  /** What else is known of it, each with its name: the receipt, how it was paid. */
  facts?: readonly StatusCardFact[];
  /** What to do about it here: «Volver a enviar», «Descargar el recibo». */
  action?: ReactNode;
};

/**
 * The state of something, as a widget: what it is, who put it there and when, what follows.
 *
 *     <StatusCard
 *       title="Verificación" label="Aprobado" tone="good"
 *       by="Ana Gutiérrez" at="27/12/2026 11:45"
 *       figure="Bs 50,00"
 *       facts={[{ label: "Recibo", value: "N.º 0010" }]}
 *     />
 *
 * Context: a review was written as a form that nobody can fill — «Revisado por», «Revisado el» —
 * and its answer, whether it was approved, was a small tag somewhere else. The state is the
 * answer, so it is the word that is read first; who and when explain it, under it. A `Tag` is the
 * same state where there is one line, `StatusBar` where it is on its way, `Callout` a notice about
 * something; this is the state with its reasons, for the place it is the subject of: a record's
 * review, a payment's, a delivery's.
 *
 * It is written to be composed: every part but the word is optional, and the card takes the width
 * it is given — on a phone the figure keeps the first line and the facts go two by two.
 */
export function StatusCard({
  label,
  title,
  tone = "neutral",
  icon,
  by,
  at,
  detail,
  figure,
  facts = [],
  action,
}: StatusCardProps) {
  const look = SEAL[tone];
  const Icon = icon ?? look.icon;
  return (
    <div
      role="group"
      aria-label={title === undefined ? label : `${title}: ${label}`}
      data-ui="status-card"
      data-tone={tone}
      className={`@container/status flex min-w-0 flex-col gap-3 rounded-ui-card border bg-ui-card p-4 ${look.edge}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden
          className={`grid size-(--size-control-lg) shrink-0 place-items-center rounded-pill ${look.seal}`}
        >
          <Icon className="size-5" strokeWidth={2} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          {title === undefined ? null : (
            <span className="text-micro font-medium text-muted">{title}</span>
          )}
          <span data-ui="status-card.label" className="text-title font-semibold text-ink">
            {label}
          </span>
          {by === undefined && at === undefined ? null : (
            <span className="flex min-w-0 flex-col text-meta text-muted @md/status:flex-row @md/status:gap-x-2">
              {by === undefined ? null : <span className="wrap-anywhere">{by}</span>}
              {at === undefined ? null : <span className="tabular-nums">{at}</span>}
            </span>
          )}
        </div>
        {figure === undefined ? null : (
          <span
            data-ui="status-card.figure"
            className="shrink-0 text-title font-semibold text-ink tabular-nums"
          >
            {figure}
          </span>
        )}
      </div>
      {detail === undefined ? null : (
        <p data-ui="status-card.detail" className="text-meta text-ink">
          {detail}
        </p>
      )}
      {facts.length === 0 ? null : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 @lg/status:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 flex-col">
              <dt className="text-micro text-muted">{fact.label}</dt>
              <dd className="min-w-0 text-meta font-medium wrap-anywhere text-ink">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {action === undefined ? null : (
        <div className="flex flex-wrap gap-2 *:max-sm:grow">{action}</div>
      )}
    </div>
  );
}
