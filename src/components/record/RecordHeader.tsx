"use client";

import {
  ActionDock,
  DockBand,
  DockHostContext,
  type RecordDockProps,
} from "@sincpro/web-ui/components/record/ActionDock";
import type { Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import {
  DirtyBar,
  type DirtyState,
  useJustSaved,
} from "@sincpro/web-ui/components/record/DirtyActions";
import { isDockFloating } from "@sincpro/web-ui/components/record/dock";
import { HeaderIdentity } from "@sincpro/web-ui/components/record/HeaderIdentity";
import { HeaderRail } from "@sincpro/web-ui/components/record/HeaderRail";
import { RecordPage, RecordSurface } from "@sincpro/web-ui/components/record/RecordPage";
import { ThumbBar, thumbPlan } from "@sincpro/web-ui/components/record/ThumbBar";
import { useDockPlace } from "@sincpro/web-ui/components/record/useDockPlace";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { useFormStyle } from "@sincpro/web-ui/foundations/form";
import type { Surface, Tone } from "@sincpro/web-ui/foundations/types";
import { useViewStyle, type ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import type { LucideIcon } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";

/* ==================================================================== *
 *  THE SHAPE OF A RECORD — the rail and the sheet.
 *
 *  Two bands, and the split is the one that makes the header legible:
 *
 *      RAIL   a control bar, LIGHT by default (`canvas`, a hairline below). What
 *             is NOT about this record but about my position in front of it:
 *             where I am, which of eighty I am on, what I can do to it, what
 *             state it is in.
 *      SHEET  white. The record: its name, what describes it, what hangs off
 *             it, and its faces.
 *
 *  One dark band per screen, and it is the application bar (docs/PRINCIPLES.md
 *  §1): a dark rail under a dark bar reads as two headers and the record loses
 *  its top. `Record.Rail surface="chrome"` stays as an explicit option for a
 *  record that owns the screen's only dark band (a dialog, an embedded panel
 *  with no application bar) — it sets a `SurfaceProvider`, so everything on the
 *  rail (buttons, breadcrumb, status bar, pager) follows without being told.
 *
 *      ┌─ rail (canvas) ───────────────────────────────────────────┐
 *      │ Facturas › FAC/2026/0118 › …               12 / 80  ‹  ›  │
 *      │ [Registrar pago][Enviar][⋯]   borrador▸publicada▸pagada   │
 *      │ [Bs 9.000 por cobrar] [Bs 3.480 cobrados]                 │
 *      ├─ sheet (white) ───────────────────────────────────────────┤
 *      │ FACTURA DE CLIENTE             [1 pago] [2 entregas]      │
 *      │ FAC/2026/0118                 [vencida]                   │
 *      │ Ferretería Sur · NIT 1023456027 · Bs 12.480,00            │
 *      │ líneas │ otra información │ pagos │ entregas ²            │
 *      └───────────────────────────────────────────────────────────┘
 *
 *  The smart buttons go in the SHEET and next to the title, not in the rail:
 *  they belong to the record —what hangs off THIS— and not to my position in
 *  front of it. In the rail they also fattened the band, because a two-line box
 *  next to one-line controls imposes its height on the whole row.
 * ==================================================================== */

export type RecordHeaderProps = {
  crumbs?: readonly Crumb[];
  pager?: ReactNode;
  /** The action buttons. At most three visible + a `Menu` with `iconOnly`, and
   *  the rule for choosing which three: the ones that PRODUCE something new,
   *  never the navigation ones. They take the rail's surface from context: write
   *  them without `surface`, light by default, dark on `Record.Rail surface="chrome"`. */
  actions?: ReactNode;
  /** Everything around the record: its notices, conversation and history — an
   *  `Activity`. Never inside the sheet: it is about the record, not part of the form. */
  activity?: ReactNode;
  /**
   * Where the activity goes, as the record's width allows (THE PAGE, in `RecordPage`).
   *
   *     auto    a column at the RIGHT of the sheet, joined to it, when the page is
   *             `--container-beside` wide, and a card BELOW the sheet when it is not.
   *             **The default.**
   *     below   always below the sheet, at its width.
   *
   * It is said by the RECORD and not guessed from the child: the flex direction is set by
   * this container, and a parent that inspects what it was handed to decide how to lay
   * itself out breaks the next time someone wraps the panel in something else.
   */
  activityLayout?: "auto" | "below";
  /** How wide the page column gets. `reading` (the default) stops the sheet at
   *  `--container-sheet`, centred, and lines the rail up with it; `full` takes the whole page
   *  — a record whose body is a wide table. */
  width?: "reading" | "full";
  /** The band across the paper's corner (`RecordRibbon`): what the record IS now. */
  ribbon?: ReactNode;
  /** `StatusBar` (where is it at?), the activity's `Timeline` (what happened to get
   *  here?), or both: they are different questions and many records only have one. */
  status?: ReactNode;
  /** The category, small and above the name: «factura de cliente». It makes a
   *  name like `NF-02/2026/00137` mean something without deducing it from the
   *  format. */
  kicker?: string;
  icon?: LucideIcon;
  title: ReactNode;
  /** The metadata that only DESCRIBES. In mono: the machine wrote it. */
  subtitle?: ReactNode;
  tag?: { label: string; tone?: Tone };
  /** The record's key figure, as large as the title, on the right. See `RecordIdentity`. */
  figure?: { label: string; value: ReactNode };
  /** The rail's band. `canvas` (the default) is a light control bar with a hairline below;
   *  `chrome` is the dark band, an explicit choice for a record that owns the screen's
   *  only dark band (no dark application bar above it). */
  railSurface?: Surface;
  /** The counters that TAKE you somewhere else. They go in the sheet and next
   *  to the title — they belong to the record, not to my position in front of
   *  it. */
  smart?: ReactNode;
  /** How the record stands, in figures (`Metrics`): a row of its own at the foot of the rail;
   *  without a rail, under the name. */
  metrics?: ReactNode;
  aspects?: ReactNode;
  /** There are unsaved changes. Its presence REPLACES the action buttons with
   *  save/discard, and it is not an aesthetic decision: running «Registrar pago» on
   *  an edited and unsaved invoice runs with the old values, and whoever pressed
   *  it has no way to know. As long as there are changes, the only thing that
   *  can be done is confirm them or throw them away. */
  dirty?: DirtyState;
  /** What is WRONG with the record — `RecordBlocking`. Always visible, outside the sheet:
   *  between the rail and the paper, never among the fields (see `RecordNotices`). */
  blocking?: ReactNode;
  /** The rest of the record's notices, as one indicator — `RecordNoticeIndicator`. In the
   *  rail next to the counters; without a rail, first in the record, next to them. */
  indicator?: ReactNode;
  /** Whether the record sits on paper — a fact of WHERE it is mounted (`Record`'s
   *  `placement`). Only in comfortable: compact (the peek) is always one surface. Omitted, it
   *  is guessed from the rail: crumbs, pager or actions mean a page. */
  paper?: boolean;
  /**
   * The record's actions FLOATING (`ActionDock`): in place of `actions` and of
   * Save / Discard on the rail, one pill that, at the top, sits over the paper and stays in
   * view as the record scrolls; at the bottom, the settings bar's place. The rail keeps where
   * I am, which of eighty, and the state.
   */
  dock?: RecordDockProps;
  /** How the record is drawn — `traditional` or `modern`. Absent, the
   *  `ViewStyleProvider`'s. See `foundations/viewStyle.tsx`. */
  look?: ViewStyle;
  /** The record body. It sits IN the paper with the title, so groups, tabs
   *  and the page are one white sheet on the ground — Odoo's `<sheet>`. */
  children?: ReactNode;
};

/**
 * Whether the record looks mounted on a page, and so sits on Odoo's `<sheet>`: white on the ground, hairline, not a
 * shadow. It exists on the PAGE, where the chrome rail is a real band
 * (crumbs, pager, actions). A drawer is compact so it never has one.
 * A dialog is comfortable but has no crumbs or actions — and it IS
 * already a card. Status alone is not a page.
 *
 * And `dirty` does not decide it. Whether the record sits on paper is a fact of WHERE it
 * is mounted, and that does not change while someone types; `dirty` does, with the first
 * letter. Deciding by it swapped the whole tree under the paper at that letter — the field
 * being written was unmounted and lost the focus. Save and Discard still appear: in the
 * rail, which is a sibling and moves nothing.
 *
 * Crumbs, pager and actions are only the GUESS for when the mount is not said: they can
 * arrive late (loaded, allowed) and the guess flips with them. `paper`, when given, is the
 * answer — the rail's contents no longer decide it.
 */
const looksLikeAPage = ({ crumbs, pager, actions, dock }: RecordHeaderProps): boolean =>
  crumbs !== undefined || pager !== undefined || actions !== undefined || dock !== undefined;

/** A button of the record is gone the moment it did its work —Save once it has saved, «Aprobar»
 *  once it is approved—, and the focus that was on it fell to the page: a keyboard was left at
 *  the top of the document. It comes back to the record's name: where reading the record starts,
 *  and announced together with what happened. Who had the focus nowhere is left where they are. */
function useFocusWhenItsButtonGoes(name: RefObject<HTMLElement | null>): void {
  const held = useRef<Element | null>(null);
  useEffect(() => {
    const record = name.current?.closest("article");
    if (record === null || record === undefined) return;
    const hold = ({ target }: FocusEvent) => {
      held.current = target instanceof Element ? target : null;
    };
    /* One that is being taken away says it too on Chrome, while it is still there: a moment
       later it is known which of the two it was. */
    const release = ({ target }: FocusEvent) =>
      queueMicrotask(() => {
        if (held.current === target && held.current?.isConnected === true)
          held.current = null;
      });
    record.addEventListener("focusin", hold);
    record.addEventListener("focusout", release);
    return () => {
      record.removeEventListener("focusin", hold);
      record.removeEventListener("focusout", release);
    };
  }, [name]);
  /* After every drawing: which one takes the button away is nobody's to say here. */
  useEffect(() => {
    if (held.current === null || held.current.isConnected) return;
    held.current = null;
    const isLost =
      document.activeElement === null || document.activeElement === document.body;
    if (isLost) name.current?.focus({ preventScroll: true });
  });
}

/** ONE column for the rail and the page: the rail used to span the screen while the sheet
 *  stopped at 72rem, so on a wide desk the buttons sat 250 px left of the paper they act on
 *  and the record read as two things. */
function columnOf(isFull: boolean, isBeside: boolean): string {
  if (isFull) return "";
  return isBeside
    ? "mx-auto w-full max-w-(--container-record)"
    : "mx-auto w-full max-w-(--container-sheet)";
}

export function RecordHeader(props: RecordHeaderProps) {
  const {
    crumbs,
    pager,
    status,
    railSurface = "canvas",
    smart,
    metrics,
    indicator,
    dirty,
    activity,
    activityLayout = "auto",
    width = "reading",
    ribbon,
    blocking,
    dock,
    children,
  } = props;
  const isCompact = useDensity() === "compact";
  const look = useViewStyle(props.look);
  /* The «settings» and «sections» form styles (`FormStyleProvider`): Save and Discard float
     at the bottom (`DirtyBar`) instead of taking the rail and the thumb bar, and the record has
     no white sheet of its own — its sections are the cards, on the ground. */
  const isSaveFloating = useFormStyle() !== "dense";
  /* «Guardado» is said where Save was; a record whose rail exists only while it has changes
     keeps it for that moment, or the answer would leave with the question. */
  const saved = useJustSaved(dirty);
  const name = useRef<HTMLHeadingElement>(null);
  useFocusWhenItsButtonGoes(name);

  /* Floating, the pill holds the actions AND Save / Discard: the rail keeps the rest. */
  const isDocked = dock !== undefined && isDockFloating(dock, look, isCompact);
  const pill = useDockPlace(isDocked, dirty !== undefined);
  const actions = isDocked ? undefined : dock !== undefined ? (
    <ActionDock {...dock} look="bare" placement="inline" />
  ) : (
    props.actions
  );
  const isSaidInRail = !isSaveFloating && !isDocked;
  const railDirty = isSaidInRail ? dirty : undefined;

  /* In compact the rail goes away ENTIRELY, and it is not for room: in a
     preview, the breadcrumbs and the pager belong to the surface that opened it
     —the list behind is still there—. A rail inside another rail is two bars
     saying where I am. What the rail held for the RECORD does not go with it:
     its actions as data (`Record.Dock`) float at the bottom of the drawer, and
     Save / Discard too (`DirtyBar`). Actions drawn by hand (`Record.Actions`)
     are the application's to place, in the drawer's own strip (`Peek actions`).

     The state does survive: it moves to the sheet, below the title. It is the
     only thing in the rail that belongs to the RECORD and not to my position in
     front of it. */
  const hasRail =
    !isCompact &&
    ((saved && isSaidInRail) ||
      crumbs !== undefined ||
      pager !== undefined ||
      actions !== undefined ||
      status !== undefined ||
      metrics !== undefined ||
      railDirty !== undefined);
  const hasPaper = !isCompact && (props.paper ?? (hasRail && looksLikeAPage(props)));

  /* The activity column at the RIGHT of the sheet when the page is wide (THE PAGE). */
  const isBeside = activity !== undefined && activityLayout === "auto";
  const column = columnOf(width === "full", isBeside);
  /* The thumb bar's content (see THE THUMB BAR in `ThumbBar`): dirty first, else the primary. */
  const thumb = thumbPlan({ withRail: hasRail, actions, dirty: railDirty });
  const counters =
    smart === undefined && indicator === undefined ? null : (
      <>
        {smart}
        {indicator}
      </>
    );

  const record = (
    <>
      <HeaderIdentity
        nameRef={name}
        kicker={props.kicker}
        icon={props.icon}
        title={props.title}
        subtitle={props.subtitle}
        tag={props.tag}
        figure={props.figure}
        aspects={props.aspects}
        counters={hasRail ? null : counters}
        status={hasRail ? undefined : status}
        metrics={hasRail ? undefined : metrics}
      />
      {children}
    </>
  );

  return (
    <DockHostContext value={pill.host}>
      {hasRail ? (
        <HeaderRail
          look={look}
          surface={railSurface}
          column={hasPaper ? column : ""}
          crumbs={crumbs}
          pager={pager}
          counters={counters}
          status={status}
          metrics={metrics}
          actions={actions}
          thumb={thumb}
          dirty={railDirty}
          saved={saved}
          isSaidHere={isSaidInRail}
        />
      ) : null}

      {hasPaper ? (
        <RecordPage
          ribbon={ribbon}
          blocking={blocking}
          activity={activity}
          isBeside={isBeside}
          isFull={width === "full"}
          hasSheet={!isSaveFloating}
          column={column}
        >
          {record}
        </RecordPage>
      ) : (
        <RecordSurface ribbon={ribbon} blocking={blocking} activity={activity}>
          {record}
        </RecordSurface>
      )}

      {thumb.mode === null ? null : (
        <ThumbBar mode={thumb.mode} dirty={railDirty} primaries={thumb.primaries} />
      )}
      {/* Save / Discard float when the form style says so — and in compact, where the rail
          that would hold them is not drawn. */}
      {(isSaveFloating || isCompact) && !isDocked ? (
        <DirtyBar dirty={dirty} saved={saved} />
      ) : null}
      {!isDocked ? null : pill.isGiven ? (
        /* Given away: an empty band where the taker draws its pill. */
        <DockBand ref={pill.band} />
      ) : (
        <ActionDock {...dock} dirty={dirty} saved={saved} placement="bottom" />
      )}
    </DockHostContext>
  );
}
