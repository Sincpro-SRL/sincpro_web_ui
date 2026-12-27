"use client";

import {
  DirtyActions,
  type DirtyState,
  pillShapeOf,
  SavedMark,
} from "@sincpro/web-ui/components/record/DirtyActions";
import {
  type DockAction,
  type DockMoment,
  type DockMore,
  dockOption,
  dockPlan,
  dockSections,
  dockShortcuts,
} from "@sincpro/web-ui/components/record/dock";
import { DockMessage } from "@sincpro/web-ui/components/record/DockMessage";
import { MoreActions } from "@sincpro/web-ui/components/record/MoreActions";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { keysLabel } from "@sincpro/web-ui/foundations/keys";
import {
  useKeyboardPlatform,
  useKeysHint,
  useShortcuts,
} from "@sincpro/web-ui/foundations/shortcut";
import { SurfaceProvider, useSurface } from "@sincpro/web-ui/foundations/surface";
import { Button, type ButtonRole } from "@sincpro/web-ui/primitives/button/Button";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { Check } from "lucide-react";
import {
  createContext,
  type CSSProperties,
  type ReactNode,
  type Ref,
  use,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  THE ACTION DOCK — the record's actions, floating: the modern style's.
 *
 *  Context: the «settings» form style floats Save and Discard in a dark pill at the bottom,
 *  and it read as an identity of its own. This tries the same pill for ALL of a record's
 *  actions: at rest it sits over the paper, and as the record scrolls it stays in view —
 *  the rail, with the actions on it, scrolled away with the first swipe.
 *
 *      ┌──────────────── ground ─────────────────┐
 *      │      ( Enviar  Imprimir ▾  ⋯  [Registrar pago] )      ← the dock
 *      │ ┌─ paper ─────────────────────────────┐ │
 *      │ │ FAC/2026/0115                         │
 *
 *  What it holds is DECIDED from the actions (see `dockPlan`): the primary, gold and last;
 *  `visible` secondary ones; the rest in «Más ⋯», sub-actions as submenus, the destructive
 *  ones apart. Before them, what the moment is (`moment`: «Colegiado observado · falta el
 *  certificado»). While there are changes it holds «Cambios sin guardar · Descartar · Guardar»
 *  instead — the same precedence as the rail: with unsaved changes the only thing to do is
 *  keep or drop them —, «Guardado» for a moment after, and the state again.
 *
 *  ── Its shape ─────────────────────────────────────────────────────────
 *
 *  The settings bar's: a pill holding pills (`--ui-button-radius` is the pill's), the dark
 *  band (`chrome`) with its hairline, the floating shadow. `look="canvas"` tries it light, a
 *  card on the page. The secondary actions are quiet (`ghost`): in a pill, three bordered
 *  boxes beside the gold one are four things shouting.
 * ==================================================================== */

/** Where the dock goes. `bottom` floats it, stuck to the bottom of what scrolls; `inline` draws
 *  only the pill — its host places it (`Record.Dock` does). A pill resting in the rail and
 *  floating at the TOP on scroll was tried and dropped: the actions float at the bottom. */
export type DockPlacement = "bottom" | "inline";

/** The pill's band: the dark one (the settings bar's), a light card — or `bare`: no pill at
 *  all, the actions as the rail's buttons (the record's `traditional` style draws them so). */
export type DockLook = "chrome" | "canvas" | "bare";

export interface ActionDockProps {
  actions: readonly DockAction[];
  /** How many secondary actions are seen beside the primary; the rest wait in «Más». */
  visible?: number;
  /** How «Más» says whose each action is, when they carry a `group` — or the application's own
   *  «Más», drawn from the same sections. */
  grouping?: DockMore;
  /** Unsaved changes: the dock holds Discard and Save instead of the actions. */
  dirty?: DirtyState;
  /** It has just saved: «Guardado» for a moment (`useJustSaved`). */
  saved?: boolean;
  placement?: DockPlacement;
  /** Centred over what it acts on, or at its end. */
  align?: "center" | "end";
  look?: DockLook;
  /** The toolbar's accessible name: «Acciones de la factura». */
  label?: string;
  /** What the pill says before its actions — «3 elegidas ✕» over a list's chosen rows. Drawn
   *  on the pill's band: write it with `useSurface()` colours. For a sentence, `moment`. */
  lead?: ReactNode;
  /**
   * What the moment is, said before the actions and the same on every screen: «Colegiado
   * observado · falta el certificado». The screen changes it with the record's state. While
   * there are changes the pill says those instead (`DirtyState.message`/`detail`), then
   * «Guardado» for a moment, and then this again — one place that changes, with a short rise.
   */
  moment?: DockMoment;
}

/** From the menu's trigger to past the pill's edge, so the panel stands off the pill. */
const PILL_EDGE = 14;
const PILL = { "--ui-button-radius": "var(--radius-pill)" } as CSSProperties;

/** One action as a button, its shortcut in its title and in `aria-keyshortcuts`. */
function DockButton({
  action,
  role,
  size,
  surface,
}: {
  action: DockAction;
  role: ButtonRole;
  size?: "sm";
  surface: "canvas" | "chrome";
}) {
  const hint = useKeysHint(action.shortcut);
  return (
    <Button
      role={role}
      size={size}
      surface={surface}
      icon={action.icon}
      disabled={action.disabled}
      onClick={action.onSelect}
      title={hint === undefined ? undefined : `${action.label} (${hint.label})`}
      aria-keyshortcuts={hint?.aria}
    >
      {action.label}
    </Button>
  );
}

/** Where a record's actions go: as the rail's buttons, or floating at the bottom of the screen.
 *  Absent, the record's style decides: `traditional` → `rail`, `modern` → `bottom`. */
export type RecordDockPlacement = "rail" | "bottom";

/** What `Record.Dock` takes: the dock's, with the record's placements. */
export type RecordDockProps = Omit<ActionDockProps, "dirty" | "saved" | "placement"> & {
  placement?: RecordDockPlacement;
};

/** The same actions with no pill: the rail's buttons — the primary first and gold, the
 *  secondary ones bordered, «⋯» with the rest. What the `traditional` style draws. */
function Bare({
  actions,
  visible,
  dirty,
  saved,
  label,
  moment,
  grouping,
}: Required<Pick<ActionDockProps, "actions" | "visible">> &
  Pick<ActionDockProps, "dirty" | "saved" | "label" | "moment" | "grouping">) {
  const copy = useUiCopy();
  const surface = useSurface();
  const platform = useKeyboardPlatform();
  const label_ = (keys: string) => keysLabel(keys, platform);
  const plan = dockPlan(actions, visible);
  const tone = surface === "chrome" ? "chrome" : "canvas";
  if (dirty !== undefined) {
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <DirtyActions {...dirty} />
      </div>
    );
  }
  return (
    <div
      role="toolbar"
      aria-label={label ?? copy.dock.label}
      data-ui="dock.bare"
      className="flex min-w-0 shrink-0 items-center gap-1.5"
    >
      <DockMessage moment={moment} />
      {plan.primary === undefined ? null : (
        <DockButton action={plan.primary} role="primary" size="sm" surface={tone} />
      )}
      {plan.shown.map((action) =>
        action.items === undefined ? (
          <DockButton
            key={action.id}
            action={action}
            role="secondary"
            size="sm"
            surface={tone}
          />
        ) : (
          <Menu
            key={action.id}
            role="secondary"
            size="sm"
            surface={surface === "chrome" ? "chrome" : "canvas"}
            label={action.label}
            icon={action.icon}
            groups={[{ options: action.items.map((one) => dockOption(one, label_)) }]}
          />
        ),
      )}
      <MoreActions
        sections={dockSections(plan, actions)}
        grouping={grouping}
        keys={label_}
        size="sm"
        surface={tone}
      />
      <SavedMark saved={saved === true} />
    </div>
  );
}

/** The pill alone: the actions, or Save and Discard. */
function Pill({
  actions,
  visible,
  dirty,
  saved,
  look,
  label,
  lead,
  moment,
  grouping,
}: Required<Pick<ActionDockProps, "actions" | "visible">> & {
  look: "chrome" | "canvas";
} & Pick<ActionDockProps, "dirty" | "saved" | "label" | "lead" | "moment" | "grouping">) {
  const copy = useUiCopy();
  const platform = useKeyboardPlatform();
  const label_ = (keys: string) => keysLabel(keys, platform);
  // Fit the actual translated controls, including the selection lead. A panel
  // can be narrower than the window. Retry the full layout when it grows.
  const ref = useRef<HTMLDivElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  const maximum = Math.max(0, Math.min(visible, actions.length));
  const [limit, setLimit] = useState(maximum);
  const editing = dirty !== undefined;
  const signature = JSON.stringify(
    actions.map((a) => [a.id, a.label, a.primary, a.tucked, a.danger, a.group]),
  );
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    setLimit(maximum);
    if (!parent || typeof ResizeObserver === "undefined") return;
    let last = parent.clientWidth;
    const observer = new ResizeObserver(() => {
      if (parent.clientWidth !== last) {
        last = parent.clientWidth;
        setLimit(maximum);
      }
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [signature, maximum, editing]);
  const plan = dockPlan(actions, limit, limit < maximum);
  useLayoutEffect(() => {
    if (editing || limit === 0) return;
    const cut = [ref.current, buttons.current].some(
      (row) => row !== null && row.scrollWidth > row.clientWidth + 1,
    );
    if (cut) setLimit(Math.max(0, limit - 1));
  }, [editing, limit, signature, lead, moment]);
  /* In a narrow dock the sentence takes a line of its own, over the buttons: beside them it was
     cut to «Comprob…», the one thing of the pill that says why it is there. */
  const stacked = !editing && (saved === true || moment !== undefined);
  return (
    <SurfaceProvider value={look}>
      <div
        role="toolbar"
        aria-label={label ?? copy.dock.label}
        ref={ref}
        data-ui="dock.pill"
        style={PILL}
        className={`pointer-events-auto flex max-w-full min-w-0 items-center justify-center gap-1 p-1.5 shadow-float *:shrink-0 ${limit === 0 && !editing ? "flex-wrap rounded-box" : pillShapeOf(dirty)} ${stacked ? "@max-handheld/dock:flex-col @max-handheld/dock:items-stretch @max-handheld/dock:rounded-box @max-handheld/dock:pt-2.5" : ""} ${
          look === "chrome"
            ? "border border-chrome-edge bg-chrome"
            : "border border-line bg-surface"
        }`}
      >
        {/* ONE live region for the pill, mounted with it and outside the branch that swaps:
            a region inserted together with its words is not reliably read. What is pending is
            not announced on every keystroke — Save carries the count as its description. */}
        <span role="status" className="sr-only">
          {dirty !== undefined
            ? ""
            : saved === true
              ? copy.record.saved
              : (moment?.text ?? "")}
        </span>
        {dirty !== undefined ? (
          <DirtyActions {...dirty} floating />
        ) : (
          <>
            {/* «Guardado» takes the sentence's place for a moment, then the state again. */}
            <DockMessage
              whole
              moment={
                saved === true
                  ? { text: copy.record.saved, tone: "good", icon: Check }
                  : moment
              }
            />
            <div
              ref={buttons}
              className={`flex max-w-full min-w-0 items-center justify-center gap-1 *:shrink-0 ${limit === 0 ? "flex-wrap" : ""}`}
            >
              {lead}
              {plan.shown.map((action) =>
                action.items === undefined ? (
                  <DockButton key={action.id} action={action} role="ghost" surface={look} />
                ) : (
                  <Menu
                    key={action.id}
                    role="ghost"
                    surface={look}
                    label={action.label}
                    icon={action.icon}
                    groups={[{ options: action.items.map((one) => dockOption(one, label_)) }]}
                  />
                ),
              )}
              <MoreActions
                sections={dockSections(plan, actions)}
                grouping={grouping}
                keys={label_}
                surface={look}
                offset={PILL_EDGE}
              />
              {plan.primary === undefined ? null : (
                <DockButton action={plan.primary} role="primary" surface={look} />
              )}
            </div>
          </>
        )}
      </div>
    </SurfaceProvider>
  );
}

export function ActionDock({
  actions,
  visible = 2,
  grouping,
  dirty,
  saved,
  placement = "bottom",
  align = "center",
  look = "chrome",
  label,
  lead,
  moment,
}: ActionDockProps) {
  /* The combinations run while the dock is on screen; while there are changes Save answers
     Mod+S itself. */
  useShortcuts(dockShortcuts(actions, dirty !== undefined));
  const pill =
    look === "bare" ? (
      <Bare
        actions={actions}
        visible={visible}
        grouping={grouping}
        dirty={dirty}
        saved={saved}
        label={label}
        moment={moment}
      />
    ) : (
      <Pill
        actions={actions}
        visible={visible}
        grouping={grouping}
        look={look}
        lead={lead ?? undefined}
        moment={moment}
        dirty={dirty}
        saved={saved}
        label={label}
      />
    );
  if (placement === "inline") return pill;
  return <DockBand align={align}>{pill}</DockBand>;
}

/**
 * The band a floating pill sits in. Sticky to the edge of what scrolls, as the settings bar: no
 * padding to keep in sync with its height, and at the end of the page it settles in its place in
 * the flow. Only the pill takes the pointer — the band around it lets the page be pressed through.
 * The dock draws its own; the record's place (`DockHost`) draws an empty one for a pill to come.
 */
export function DockBand({
  align = "center",
  ref,
  children,
}: {
  align?: "center" | "end";
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  return (
    <div
      ref={ref}
      data-ui="dock"
      data-placement="bottom"
      className={`@container/dock pointer-events-none sticky bottom-0 z-20 mt-auto flex px-3 pt-3 safe-bottom ${
        align === "end" ? "justify-end" : "justify-center"
      }`}
    >
      {children}
    </div>
  );
}

/* ==================================================================== *
 *  ONE PILL PER SCREEN — the record's floating place.
 *
 *  Context: a record in the modern style floats its actions at the bottom, and a collection
 *  inside it (an embedded `List`) floats what is done to its chosen rows at the bottom too:
 *  two pills in the same spot, one over the other, two «Enviar» and no way to tell whose.
 *  There is ONE place, and it is the record's: while rows of a collection are chosen their
 *  pill TAKES it — «2 elegidos ✕ · Enviar · Imprimir» where «Enviar · ⋯ · Registrar pago» was —
 *  and gives it back when the choice is cleared. With unsaved changes the record keeps it:
 *  Save / Discard is the only thing to do then, and the chosen rows' actions go to the
 *  collection's own bar.
 *
 *  The pill that takes the place is drawn by its owner, into the record's band (a portal):
 *  the record does not need to know what a collection does with its rows.
 * ==================================================================== */

export type DockHost = {
  /** The band the taking pill is drawn into; `null` until the record has drawn it. */
  target: HTMLElement | null;
  /** The record is saying Save / Discard: its place is not given away. */
  dirty: boolean;
  /** Takes the place; the returned function gives it back. */
  take: () => () => void;
};

export const DockHostContext = createContext<DockHost | null>(null);

/** The floating place of the record this is inside, if it has one. */
export function useDockHost(): DockHost | null {
  return use(DockHostContext);
}
