import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import type { MenuGroup, MenuOption } from "@sincpro/web-ui/primitives/menu/Menu";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE DOCK'S PLAN — which actions are seen, and which wait in «Más».
 *
 *  Context: a record's actions were written as buttons, by hand, on every screen —
 *  «three at most and a `⋯`», a rule each screen applied its own way. As DATA the rule is
 *  applied once:
 *
 *      the primary        always seen, and LAST: the gold sits at the same end of the pill
 *                         whether it says «Registrar pago» or «Guardar»
 *      the next `visible` seen, in the order written; one with sub-actions is a menu
 *                         button — «Imprimir ▾»
 *      the rest           in «Más ⋯», sub-actions as submenus — «Imprimir ▸ Factura»
 *      the destructive    never beside the primary: last in «Más», apart
 *      `tucked`           in «Más» even with room — what is rarely done
 *
 *  A «Más» that would hold ONE action is not drawn: that action is drawn instead. A menu
 *  of one is a click to find what could have been seen.
 * ==================================================================== */

/**
 * What the pill SAYS about the moment, before its actions — «Colegiado observado · falta el
 * certificado», «Cambios sin guardar · se avisará al cliente al guardar», «Guardado».
 *
 * Context: the pill only offered buttons, and an application that wanted to say something
 * wrote its own node in `lead`: each screen styled its message, and the pills stopped looking
 * alike. This is the common case, drawn the same everywhere (`DockMessage`): a dot of the
 * tone, the sentence, and under it the help that explains it. It is DATA the screen changes
 * with its state — the record's stage, why it cannot go on, what saving will do —, not copy
 * fixed in the component.
 */
export interface DockMoment {
  /** The sentence, short: it truncates before the buttons give way. */
  text: string;
  /** The help under it, quieter: why, or what happens next. */
  detail?: string;
  /** What the moment means: `warn` something waits for you, `bad` something failed, `good`
   *  done, `info` news. Without this, `neutral`. Never alone: the text says it too. */
  tone?: Tone;
  /** In place of the dot, when a mark says it faster. */
  icon?: LucideIcon;
  /** Something is happening right now (saving, sending): the dot breathes. */
  busy?: boolean;
}

/** Whose some of the actions are: a record of the screen. */
export interface DockGroup {
  label: string;
  /** How it stands — «Habilitada» —: what can be done to it depends on it. */
  status?: { label: string; tone?: Tone };
}

/** One action of a dock. */
export interface DockAction {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** THE action the screen exists for: gold, always seen. One per dock — a second one is
   *  read as a secondary. */
  primary?: boolean;
  /** It destroys or undoes: drawn last in «Más», apart, never beside the primary. */
  danger?: boolean;
  /** In «Más» even with room: what is rarely done. */
  tucked?: boolean;
  onSelect?: () => void;
  /** Sub-actions: «Imprimir ▸ Factura · Remito». Seen, the action is a menu button; in
   *  «Más», a submenu. Its own `onSelect` is not run — a row that opens does not also do. */
  items?: readonly DockAction[];
  /** The keys that run it, as people read them — «Ctrl+P». A hint in the menu. */
  shortcut?: string;
  /** The line under it, in the menu. */
  hint?: string;
  /** Whose it is, when the screen shows several records: «Cuenta de acceso». In «Más» its
   *  actions read together under that name. */
  group?: string | DockGroup;
  disabled?: boolean;
}

export interface DockPlan {
  primary: DockAction | undefined;
  /** The secondary actions seen, in order. */
  shown: DockAction[];
  /** «Más»: the rest, and the destructive ones apart. */
  more: DockAction[];
  danger: DockAction[];
}

/**
 * How «Más» says whose each action is, when they have a `group`:
 *
 *      sections   the name, and its actions hanging from it          Cuenta
 *                 — the default: read at a glance                     │ Restablecer
 *      columns    the same, side by side: the whole screen's          Colegiado │ Cuenta
 *                 actions in one look; one under the other on a phone
 *      note       flat, the name in parentheses after each           Restablecer (Cuenta)
 *                 — two or three actions, a heading each is too much
 *      submenus   the name is a row that opens its actions           Cuenta ▸
 *                 — many of each: only the names are in sight
 */
export type DockGrouping = "sections" | "columns" | "note" | "submenus";

/** What an application's own «Más» is given: the sections, and how to run one of their actions —
 *  the panel closes first. */
export interface DockMenu {
  sections: readonly DockSection[];
  run: (action: DockAction) => void;
  close: () => void;
}

/** «Más» in one of its forms, or drawn by the application in the same panel. */
export type DockMore = DockGrouping | ((menu: DockMenu) => ReactNode);

/**
 * What a dock shows for these actions, with room for `visible` secondary ones.
 *
 *      in   [Registrar pago*, Enviar, Imprimir▸, Duplicar, Anular!], visible 2
 *      out  shown [Enviar, Imprimir]  more [Duplicar]  danger [Anular]  primary Registrar pago
 */
export function dockPlan(
  actions: readonly DockAction[],
  visible = 2,
  constrained = false,
): DockPlan {
  const primary = actions.find((one) => one.primary === true);
  const rest = actions.filter((one) => one !== primary);
  const danger = rest.filter((one) => one.danger === true);
  const candidates = rest.filter((one) => one.danger !== true && one.tucked !== true);
  const shown = candidates.slice(0, Math.max(0, visible));
  const more = rest.filter((one) => one.danger !== true && !shown.includes(one));
  /* One action alone in «Más» is drawn instead of the menu — unless it was tucked on purpose
     or something destructive shares the menu with it. */
  if (!constrained && more.length === 1 && danger.length === 0 && more[0]!.tucked !== true) {
    return { primary, shown: [...shown, more[0]!], more: [], danger };
  }
  return { primary, shown, more, danger };
}

/** How a combination is drawn — the platform's way («⌥D», «Alt+D»); as written without one. */
export type KeysLabel = (keys: string) => string;

/** An action as a menu row — its sub-actions as a submenu, its shortcut drawn for this
 *  keyboard. */
export function dockOption(
  action: DockAction,
  label: KeysLabel = (keys) => keys,
): MenuOption {
  return {
    id: action.id,
    label: action.label,
    ...(action.icon === undefined ? {} : { icon: action.icon }),
    ...(action.hint === undefined ? {} : { hint: action.hint }),
    ...(action.shortcut === undefined ? {} : { shortcut: label(action.shortcut) }),
    ...(action.disabled === undefined ? {} : { disabled: action.disabled }),
    ...(action.danger === true ? { danger: true } : {}),
    ...(action.onSelect === undefined ? {} : { onSelect: action.onSelect }),
    ...(action.items === undefined
      ? {}
      : { items: action.items.map((one) => dockOption(one, label)) }),
  };
}

/** What «Más» holds of one record — or of none in particular —, what undoes last. */
export interface DockSection extends Partial<DockGroup> {
  actions: DockAction[];
}

const labelOf = (group: DockAction["group"]): string | undefined =>
  typeof group === "object" ? group.label : group;

/**
 * «Más» by whose the actions are, as data — what every form of it is drawn from, the
 * application's own included.
 *
 * The groups go in the order the dock's `actions` were written, not the plan's: the screen's own
 * record leads even when all that is left of it undoes something. What belongs to nobody goes
 * first, and what of it undoes, last and apart.
 */
export function dockSections(
  plan: DockPlan,
  actions: readonly DockAction[] = [],
): DockSection[] {
  const inside = [...plan.more, ...plan.danger];
  const groups = new Map<string, DockGroup>();
  for (const { group } of [...actions, ...inside]) {
    if (group === undefined) continue;
    const one = typeof group === "object" ? group : { label: group };
    if (groups.get(one.label)?.status === undefined) groups.set(one.label, one);
  }
  const of = (list: readonly DockAction[], label: string | undefined) =>
    list.filter((one) => labelOf(one.group) === label);
  return [
    { actions: of(plan.more, undefined) },
    ...[...groups.values()].map((group) => ({ ...group, actions: of(inside, group.label) })),
    { actions: of(plan.danger, undefined) },
  ].filter((one) => one.actions.length > 0);
}

/** What «Más» holds as a menu's groups, for a menu a screen draws itself. */
export const moreGroups = (plan: DockPlan, keys?: KeysLabel): MenuGroup[] =>
  menuGroupsOf(dockSections(plan), "sections", keys);

/** The sections as the menu's groups, in one of the forms it comes with. */
export function menuGroupsOf(
  sections: readonly DockSection[],
  grouping: DockGrouping = "sections",
  keys?: KeysLabel,
): MenuGroup[] {
  const plain = ({ actions }: DockSection): MenuGroup => ({
    options: actions.map((one) => dockOption(one, keys)),
  });
  if (grouping === "submenus") {
    const rows = sections.map((section): MenuGroup => {
      if (section.label === undefined) return plain(section);
      const { label } = section;
      return {
        options: [{ id: `dock.group:${label}`, label, items: plain(section).options }],
      };
    });
    return rows.length === 0 ? [] : [{ options: rows.flatMap((one) => one.options) }];
  }
  return sections.map((section): MenuGroup => {
    const { label, status } = section;
    const { options } = plain(section);
    if (label === undefined) return { options };
    if (grouping === "note")
      return { options: options.map((one) => ({ ...one, note: label })) };
    return { label, status, options, nested: grouping === "sections" };
  });
}

/**
 * The combinations a dock answers: every action with a `shortcut` — sub-actions and what waits
 * in «Más» included, a shortcut is how one reaches what is not in sight. None while there are
 * changes: the actions are not there, and Save answers Mod+S itself (`DirtyActions`).
 */
export function dockShortcuts(
  actions: readonly DockAction[],
  dirty = false,
): { keys: string; label: string; run: () => void; enabled: boolean }[] {
  if (dirty) return [];
  const all = (list: readonly DockAction[]): DockAction[] =>
    list.flatMap((one) => [one, ...(one.items === undefined ? [] : all(one.items))]);
  return all(actions).flatMap((one) =>
    one.shortcut === undefined || one.onSelect === undefined
      ? []
      : [
          {
            keys: one.shortcut,
            label: one.label,
            run: one.onSelect,
            enabled: one.disabled !== true,
          },
        ],
  );
}

/** Where a record's actions go: as the rail's buttons, or floating at the bottom of the screen.
 *  Absent, the record's style decides: `traditional` → `rail`, `modern` → `bottom`. */
export type RecordDockPlacement = "rail" | "bottom";

/**
 * Whether a record's dock floats, or its actions are the rail's buttons.
 *
 * Context: THE STYLE decides when the dock does not say — the rail's buttons in `traditional`,
 * the floating pill at the bottom in `modern`; the same `DockAction`s draw both. In compact (a
 * peek) there is no rail to hold them: the dock floats at the bottom of the drawer in either
 * style. Dropping them with the rail left a previewed record with no actions — and, edited,
 * with no way to save.
 */
export function isDockFloating(
  dock: { readonly placement?: RecordDockPlacement },
  look: ViewStyle,
  isCompact: boolean,
): boolean {
  return (
    isCompact || (dock.placement ?? (look === "modern" ? "bottom" : "rail")) === "bottom"
  );
}
