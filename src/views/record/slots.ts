import type { ActivityProps } from "@sincpro/web-ui/components/activity/Activity";
import type { SheetField } from "@sincpro/web-ui/components/form/Sheet";
import type { ReloadControlProps } from "@sincpro/web-ui/components/listing/ReloadControl";
import type { RecordDockProps } from "@sincpro/web-ui/components/record/ActionDock";
import type { Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import type { RecordAuditProps } from "@sincpro/web-ui/components/record/RecordAudit";
import type { RecordNoticeSpec } from "@sincpro/web-ui/components/record/RecordNotices";
import type { RecordRibbonProps } from "@sincpro/web-ui/components/record/RecordRibbon";
import type { Stage } from "@sincpro/web-ui/components/record/stage";
import type { StatusLook } from "@sincpro/web-ui/components/record/StatusBar";
import { slot } from "@sincpro/web-ui/foundations/slots";
import type { Surface, Tone } from "@sincpro/web-ui/foundations/types";
import type { SheetLayout } from "@sincpro/web-ui/primitives/field/layout";
import type { TabNotice } from "@sincpro/web-ui/primitives/tabs/Tabs";
import type { MetricsProps } from "@sincpro/web-ui/primitives/value/Metric";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/* THE SLOTS of a record: what can be written inside `<Record>`, and what each one says. They
   draw nothing — `readRecord` reads them and `Record` decides where each goes. The mechanism
   is `foundations/slots`'; only the names and their props are here. */

export type RecordIdentity = {
  icon?: LucideIcon;
  title: ReactNode;
  /** Who or what it is about, under the title — the customer of an invoice, the
   *  supplier of an order. Second in the hierarchy: bigger than a fact, smaller than
   *  the title. */
  subtitle?: ReactNode;
  tag?: { label: string; tone?: Tone };
  /** THE figure of the record — the total of an invoice, the balance of an account —
   *  drawn as large as the title, on the right. A record usually has one number people
   *  open it for; set among the facts at body size it is just another fact. */
  figure?: { label: string; value: ReactNode };
};

/** What hangs off the record. It leads somewhere else; it is not a datum. */
export type SmartLink = {
  icon: LucideIcon;
  count?: number;
  label: string;
  onClick?: () => void;
};

/** My place in the set I came from. Not pagination: it says I can move to the
 *  next one without going back to the list. */
export type RecordPager = {
  index: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
  /** The combinations that move — Alt+P and Alt+N by default, `false` for none. */
  keys?: { prev: string; next: string } | false;
};

/** A notice of the record: the props of `Record.Notice` (a `Callout` without its × label,
 *  which the record writes from the copy table). */
export type RecordNotice = RecordNoticeSpec;

/* ── in the rail ── */

export type RailProps = {
  children?: ReactNode;
  /** The rail's surface. `canvas` (the default) is a light control bar; `chrome` is the dark
   *  band, an explicit choice. The application bar is the screen's one dark band — a dark
   *  rail under it reads as two headers and the record loses its top. */
  surface?: Surface;
};
export type CrumbsProps = { crumbs: readonly Crumb[] };
export type SmartProps = { links: readonly SmartLink[] };
export type ActionsProps = { children?: ReactNode };
export type StatusProps = {
  stages?: readonly Stage[];
  /** Which of the stages is the current one. Without this, the first. */
  current?: string;
  failed?: boolean;
  /** The stages can be chosen: pressing one moves the record there (a CRM's pipeline). */
  onSelect?: (id: string) => void;
  /** Which widget draws it (`StatusLook`). Absent: `segmented` in the modern style, `track`
   *  (Odoo's) in the traditional one. */
  look?: StatusLook;
  /** The status escape hatch, for whatever is neither of the two. */
  children?: ReactNode;
};

/** The rail: my place in front of the record. Without it, there is no band — and that
 *  is exactly what a dialog wants. */
export const Rail = slot("rail", (_props: RailProps): ReactNode => null);

export const Crumbs = slot("crumbs", (_props: CrumbsProps): ReactNode => null);

export const Pager = slot("pager", (_props: RecordPager): ReactNode => null);

/** Reading the record again, by hand or every so often: beside the position. */
export const Reload = slot("reload", (_props: ReloadControlProps): ReactNode => null);
export const Smart = slot("smart", (_props: SmartProps): ReactNode => null);

/**
 * How the record STANDS today, in figures: what a customer owes, what waits for a review, what was
 * paid this year. A row of `Metric`s of its own, under the counters and the state; pressed, a figure
 * opens the records it counts.
 *
 *     <Record.Metrics label="Estado de cuenta">
 *       <Metric label="Debe" value="Bs 75,00" detail="3 cuotas" tone="warn" />
 *       <Metric label="Pagado en 2026" value="Bs 0,00" />
 *     </Record.Metrics>
 *
 * Context: a counter (`Smart`) says how many there ever were and leads to all of them; a metric says
 * how much, now. On the paper these figures read as one more section to fill. Without a rail — a
 * dialog, the peek — they go with the record's name.
 */
export const Metrics = slot("metrics", (_props: MetricsProps): ReactNode => null);

/** The action buttons. At most three visible + a `Menu` with `iconOnly`, and
 *  the rule for which three: the ones that PRODUCE something new, never the ones that navigate.
 *  They go without `surface`: they take it from the rail (light by default; dark with `Rail surface="chrome"`).
 *
 *  Context: on a narrow record (a phone, below `--container-handheld`) the one written
 *  with `role="primary"` leaves the rail for a bar stuck to the bottom of the screen,
 *  where the thumb is — and with `dirty`, Save and Discard take that bar instead. The
 *  rest stay here. Nothing to declare: see THE THUMB BAR in `RecordHeader`. */
export const Actions = slot("actions", (_props: ActionsProps): ReactNode => null);

/** The actions FLOATING, as data (`ActionDock`): in place of `Record.Actions`,
 *  one pill over the paper that stays in view as the record scrolls, «Más» with the rest and
 *  their sub-actions, and Save / Discard in the same pill while there are changes. */
export const Dock = slot("dock", (_props: RecordDockProps): ReactNode => null);

/** The status, as DATA and not as a node: the bar lives in the rail and
 *  whoever passed it already built had to remember the rail's surface. Forgetting it
 *  painted the canvas palette on top of the chrome, and it happened. */
export const Status = slot("status", (_props: StatusProps): ReactNode => null);

/* ── on the paper ── */

export type PaperProps = {
  /** How the fields inside place their label. `horizontal` is label |
   *  value, which is Odoo's form. */
  layout?: SheetLayout;
  columns?: 1 | 2 | 3 | 4;
  /** `reading` (default): the sheet stops at a reading width, centred, with the rail lined
   *  up to it. `full`: the whole page, for a record whose body is mostly a wide table. */
  width?: "reading" | "full";
  /** `false`: no index of the sections beside them, in the styles that draw one. */
  index?: boolean;
  children?: ReactNode;
};
export type FactsProps = { fields: readonly SheetField[] };
export type PagesProps = {
  current?: string;
  onChange?: (id: string) => void;
  children?: ReactNode;
};
export type PageProps = {
  id: string;
  label: string;
  /** The face's mark. With three or more tabs, the icon is what is
   *  recognised without reading. */
  icon?: LucideIcon;
  /** How many things there are behind. `0` is drawn muted: «no hay ninguna» is an
   *  answer, and hiding it forces opening the tab to find out. */
  count?: number;
  /** That something on this face ASKS you to look at it — it failed, changed, arrived. Separate from
   *  the counter, because they are two questions: see `TabNotice`. */
  notice?: TabNotice;
  children?: ReactNode;
};

/** What has to be known about THIS record before acting on it: «este cliente tiene
 *  Bs. 1.200 en créditos pendientes · Aplicar», «posible factura duplicada», «vencida
 *  hace 12 días», a blocking error from the backend. A `Callout` — the tone, one
 *  sentence, an optional `title`, an optional `action` (secondary or ghost: the primary
 *  belongs to the rail) and `onDismiss` when it can be put away.
 *
 *  Context: written as a child of `Record` or of `Record.Paper`, as many as are true —
 *  `{overdue ? <Record.Notice tone="warn">…</Record.Notice> : null}`. Where they go is
 *  the record's, and NONE goes among the fields: a `bad` one (blocking) stays visible
 *  between the rail and the paper; the rest gather in one indicator in the rail —
 *  «⚠ 2 avisos», toned by the most urgent — that opens their list on press. Both in
 *  urgency order. A note about ONE field is that field's `note`. See `RecordNotices`.
 *
 *  Named `Notice` and not `Alert`: an ARIA `alert` interrupts the screen reader, and a
 *  notice that was already true when the record opened interrupts nothing (`Callout`
 *  is `role="status"`). */
export const Notice = slot("notice", (_props: RecordNoticeSpec): ReactNode => null);

/** What the record IS now, across the paper's corner: «PAGADA», «ARCHIVADA». A word with its
 *  tone, written as a child of `Record` or `Record.Paper`; see `RecordRibbon`. */
export const Ribbon = slot("ribbon", (_props: RecordRibbonProps): ReactNode => null);

/** Who created the record and who changed it last, on the paper's last line. */
export const Audit = slot("audit", (_props: RecordAuditProps): ReactNode => null);

/** The paper: the record. The white `<sheet>` on the floor. */
export const Paper = slot("paper", (_props: PaperProps): ReactNode => null);

/** The record's ACTIVITY panel, as DATA: its conversation, its history, its composer.
 *  The record draws the `Activity` itself and gives it what only the record has — its
 *  notices (the ones that are not blocking), and the indicator in the rail that opens the
 *  panel on them.
 *
 *  Context: it was `<Record.Chatter><Chatter open onToggle …/></Record.Chatter>`, a node
 *  the record could only place. Written as data — like `Record.Status` — the record owns
 *  the panel's open state (`defaultOpen`, or `open` + `onOpenChange` to control it), so
 *  «⚠ 2 avisos» in the rail can open it and move the focus to its notices. */
export type RecordActivityProps = Omit<
  ActivityProps,
  "open" | "onToggle" | "alerts" | "alertsId"
> & {
  /** Starts OPEN unless this says otherwise: on a big screen you see what the record has. */
  defaultOpen?: boolean;
  /** Controls the panel: then `onOpenChange` must follow it. Remembering it between
   *  records is the app's — the system only reports. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const Activity = slot("activity", (_props: RecordActivityProps): ReactNode => null);

/** The record's global facts. They are on ALL the pages, and that is why they go
 *  above the notebook and not inside one. */
export const Facts = slot("facts", (_props: FactsProps): ReactNode => null);

/** The notebook. The tabs come from the pages it holds: a page
 *  that is not written has no tab, and that is the whole declaration. */
export const Pages = slot("pages", (_props: PagesProps): ReactNode => null);

export const Page = slot("page", (_props: PageProps): ReactNode => null);
