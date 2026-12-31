"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import {
  buttonClasses,
  type ButtonRole,
  type ButtonSize,
} from "@sincpro/web-ui/primitives/button/classes";
import { menuTriggerClasses } from "@sincpro/web-ui/primitives/menu/classes";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { Check, ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  Autocomplete,
  Button as AriaButton,
  Header,
  Input,
  type Key,
  Keyboard,
  Menu as AriaMenu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  SearchField,
  Separator,
  SubmenuTrigger,
  useFilter,
} from "react-aria-components";

/* ==================================================================== *
 *  MENU — the piece half the interface hangs from.
 *
 *  Filters, "group by", favorites, the actions `⋯` and the "Create" button are
 *  the SAME control with different content. Writing it five times produces five
 *  different keyboards, and what happens in practice is that none of the five
 *  handles the arrow keys.
 *
 *  ── Driven by DATA and not by children ──────────────────────────────
 *
 *  Two concrete reasons, and neither one is about style:
 *
 *  1. The "Create" menu is built from the operations registry. With children,
 *     the list would be written twice —once in the registry and once in the
 *     JSX— and they would drift apart at the first addition.
 *  2. The keyboard and ARIA are solved ONCE. With children, every consumer has
 *     to wire `role`, `aria-activedescendant` and the arrow keys; and it
 *     doesn't.
 *
 *  ── Behaviour is React Aria's ─────────────────────────────────────────
 *
 *  The first version placed itself by hand (`fixed`, measured against the window,
 *  in a portal) and listened to the keyboard on `document`. It opened cut off at
 *  the edge of the window and never learned typeahead. Now `MenuTrigger`, `Menu`
 *  and the system's `Popover` do it: the panel flips and shifts to stay on screen,
 *  the arrows, Home/End and typing the first letter move the focus, Escape closes
 *  and gives the focus back to the trigger. What stays here is the look and the
 *  data-driven API — consumers did not change.
 *
 *  ── Submenus: an option that carries `items` ────────────────────────
 *
 *  «Imprimir ▸ Factura / Remito / Etiquetas», «Mover a ▸ almacén». Flattened
 *  into one level, that is either nine rows of «Imprimir factura», «Imprimir
 *  remito»… pushing the rest of the verbs off the panel, or a dialog opened to
 *  ask one question. An option with `items` is drawn with a trailing chevron and
 *  opens its children beside it, in the same `Popover` and with the same rows.
 *  React Aria's `SubmenuTrigger` does the rest: hover or → opens it, ← or
 *  Escape closes it and returns the focus to the parent row, and the pointer
 *  can cross diagonally to the submenu without closing it. Picking a child
 *  runs the same `onSelect` as a root option — the ids of the whole tree share
 *  one namespace, so they must be unique across levels.
 *
 *  ── Sections, and a big menu in columns ─────────────────────────────
 *
 *  A group with a `label` is a SECTION: «Pedidos», «Facturación», «Informes»
 *  under one «Ventas». Its title is the step above the rows — semibold, with
 *  the group's `icon` when it has one, on the rows' text column — so a menu of
 *  twenty entries reads as four blocks of five. When the sections are many,
 *  `layout="columns"` lays them side by side (stacked again on a phone): the
 *  whole module in one look, as an application bar's big menus need. The
 *  keyboard does not change — the arrows walk the rows in reading order.
 *
 *  A `collapsible` section is there without taking the room: one row —
 *  «Reportes financieros ▾ 9» — that unfolds its options in place when
 *  pressed, with the menu still open. It starts folded unless something in it
 *  is ticked; under a search box every section shows open.
 *
 *  A `nested` section is one whose rows BELONG to its label: they stand a step in, along a line.
 *
 *  ── «Here»: `current` ───────────────────────────────────────────────
 *
 *  On an application bar the menu that holds the screen on view is marked with
 *  a bar under its label — a shape, not only a colour — so «where am I» is
 *  answered without opening any of them. `active` is another thing: something
 *  chosen inside a control's menu (a filter on).
 * ==================================================================== */

export interface MenuOption {
  id: string;
  label: string;
  /** The line below. It exists because a thirty-entry menu without hints forces
   *  you to open each one to discover what it does. */
  hint?: string;
  icon?: LucideIcon;
  /** Beside the label, in parentheses and quieter: whose it is — «Restablecer contraseña
   *  (Cuenta de acceso)». For a flat menu about several things; in many rows of the same one,
   *  a section says it once. */
  note?: string;
  /** For the menus that CHOOSE (group by, favorites) instead of executing. */
  checked?: boolean;
  /** A hairline ABOVE this option. It separates the three rows of a date —months,
   *  quarters, years— which are one group because they combine, but read as
   *  three because they answer at three different zooms. */
  divider?: boolean;
  /** How this option is REMOVED when drawn as a chip, if removing it is not the same as
   *  choosing it again. The custom filter is the case: choosing it opens the builder, and that
   *  is not what should happen when its × is tapped. */
  onRemove?: () => void;
  disabled?: boolean;
  /** Visual mark at the end of the label. A string is drawn as a pill
   *  —"maqueta", "nuevo"—; a number as a `Count` —«Por aprobar 3», no zero—;
   *  anything else is drawn as is, which is how a status `Tag` comes in. */
  badge?: ReactNode;
  /** What THIS option does. It exists on top of the menu's `onSelect` because a
   *  menu built from a registry —twenty-five operations, each one with its own
   *  action— has no reasonable `switch` on the other side. */
  onSelect?: () => void;
  /** The keys that run this option without opening the menu, as the user reads them
   *  —«Ctrl+P», «⌘D»—. Drawn at the end of the row and linked to it for a screen reader.
   *  It is a HINT: binding the keys is the application's job, because the menu does not
   *  exist until it is opened. In an ERP the frequent verbs have a shortcut, and the menu
   *  is where people learn it. */
  shortcut?: string;
  /** It destroys or undoes — «Anular», «Eliminar»: the label and its icon in the danger tone,
   *  so it is read before it is pressed. Put such options in a group of their own, last. */
  danger?: boolean;
  /** A real link: the row is an `<a>` — a new tab with the middle button or ⌘, the
   *  application's router (React Aria's `RouterProvider`), «copy link». «Ver el sitio». */
  href?: string;
  /** With `href`, where it opens: `_blank` for another tab (`rel="noreferrer"` is added). */
  target?: "_blank";
  /** The option opens a SUBMENU with these options instead of running. Its own `onSelect`
   *  and `checked` are ignored — a row that opens something does not also do something.
   *  Children may carry `items` too, but a third level is usually a dialog in disguise. */
  items?: readonly MenuOption[];
  /** A filter people reach for every day: besides the panel, `SearchBar` draws it as a pill
   *  under the bar, on or off in one press — the panel's filters are found by those who open
   *  it, and most never do. Only in a `SearchBar`'s `filters`; a menu ignores it. */
  quick?: boolean;
}

export interface MenuGroup {
  /** The group's label, in the brand voice. Without a label, the group is just
   *  a separator — which also serves a purpose. */
  label?: string;
  /** Drawn beside the label: the sections of a big menu are told apart before they are
   *  read. Only with a `label`. */
  icon?: LucideIcon;
  /**
   * The group folds under its label, and starts folded unless something in it
   * is ticked.
   *
   * It exists for the DATE narrowings. «Fecha de pedido» is not one option, it
   * is eleven —three months, four quarters, three years— and eleven options
   * always open push the rest of the panel off the screen.
   *
   * In a `Menu` it is the section that is there without taking the room: «Reportes
   * financieros ▾» is one row, and pressing it unfolds its nine reports in place —
   * the menu stays open. A menu with a search box shows every section open: a fold
   * would hide what the search finds.
   */
  collapsible?: boolean;
  /**
   * Its options hang from its label: the label at the start in ink, the rows a step in, along a
   * line. For groups that ARE something — a record, whose actions these are. The plain label
   * stands on the rows' own column and only names a stretch of them.
   */
  nested?: boolean;
  /** How what the group is about stands — «Habilitada» —, at the end of its label: what can be
   *  done depends on it. Read, not pressed. */
  status?: { label: string; tone?: Tone };
  /**
   * The options in ONE row beside the label, as icon toggles: «Tema  ☀ ☾ 🖥». For a short
   * choice of three that reads faster as marks than as three rows — the theme in an account
   * menu. Each option needs its `icon`; its `label` names it (title and accessible name).
   */
  inline?: boolean;
  options: MenuOption[];
}

const WIDTH = {
  /** A menu of short verbs hanging off an icon: "duplicate", "delete". */
  sm: "min-w-44 max-w-64",
  md: "min-w-56 max-w-80",
  lg: "min-w-80 max-w-(--container-short)",
} as const;

/** Sections side by side take the width they need, up to the cuts panel's. */
const COLUMNS_WIDTH = "w-max max-w-(--container-cuts)";

/* A section after the first: a hairline above it in a list; in columns, a hairline on its
   start edge from `sm` up (stacked again on a phone). */
const SECTION = {
  list: "[&:not(:first-child)]:mt-1 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line [&:not(:first-child)]:pt-1",
  columns:
    "min-w-48 flex-1 [&:not(:first-child)]:mt-1 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line [&:not(:first-child)]:pt-1 sm:[&:not(:first-child)]:mt-0 sm:[&:not(:first-child)]:ml-1 sm:[&:not(:first-child)]:border-t-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:pt-0 sm:[&:not(:first-child)]:pl-1",
} as const;

/** The id of a folded section's own row. The options' ids share one namespace with it, so it
 *  carries a prefix no option id has. */
const FOLD = "\u0000fold:";

/** A submenu opens beside its row, flush against the parent panel and pulled up by the
 *  panel's padding plus its hairline (`p-1` + 1), so its first row lines up with the row that
 *  opened it — a submenu that starts half a row lower reads as belonging to the next one. */
const SUBMENU_OFFSET = 0;
const SUBMENU_CROSS_OFFSET = -5;

/** Every option of the tree by id, children included: a submenu is a separate React Aria
 *  menu with its own `onAction`, and both have to reach the same handlers. */
export function indexOptions(
  options: readonly MenuOption[],
  into: Map<string, MenuOption> = new Map(),
): Map<string, MenuOption> {
  for (const option of options) {
    into.set(option.id, option);
    if (option.items !== undefined) indexOptions(option.items, into);
  }
  return into;
}

/** A button that opens a list: the actions of a record, a filter, what to create. */
export function Menu({
  label,
  groups,
  onSelect,
  surface = "canvas",
  align = "start",
  icon: Trigger,
  /** The menu as a control of a list ("filters ▾") carries the chevron; the
   *  actions `⋯` does not, because the icon already says there is more. */
  chevron = true,
  active = false,
  iconOnly = false,
  variant = "button",
  searchPlaceholder,
  emptyText,
  width = "md",
  role,
  size = "md",
  title,
  closeOnSelect = true,
  count,
  current = false,
  layout = "list",
  header,
  trigger,
  placement,
  offset,
  tabIndex,
}: {
  label: string;
  groups: readonly MenuGroup[];
  onSelect?: (id: string) => void;
  surface?: "canvas" | "chrome";
  align?: "start" | "end";
  icon?: LucideIcon;
  chevron?: boolean;
  /** Something is chosen inside. A filter menu that doesn't look different when
   *  it filters is how someone ends up looking at a trimmed list without
   *  knowing it. */
  active?: boolean;
  /** `text` removes the frame and the background: it is the menu of an
   *  application BAR. `button` —the default— is the menu of a control. */
  variant?: "button" | "text";
  /** With a search box, the menu filters over label and hint. It only goes in
   *  when there are enough entries for searching to gain something — a search
   *  box on top of four options is one more control between the hand and what
   *  was already visible. */
  searchPlaceholder?: string;
  emptyText?: string;
  /** `md` for a menu of verbs; `lg` when the entries carry a hint that cannot be
   *  truncated without losing its reason to exist. */
  width?: keyof typeof WIDTH;
  /** The trigger looks like a BUTTON of that role. It is for the menu that
   *  starts something —"＋ Create"—, which has to look like the main action and
   *  not like a control of the list. Without this, the trigger is the usual
   *  small one. */
  role?: ButtonRole;
  size?: ButtonSize;
  /** What explains the menu on hover. It is not drawn. */
  title?: string;
  /** Icon only. `label` becomes the accessible name and the `title`, and stops
   *  being drawn — it is the actions `⋯`, where the icon already says there is
   *  more.
   *
   *  The label does NOT become optional when hidden: a menu without an
   *  accessible name is a menu a screen reader announces as "button". */
  iconOnly?: boolean;
  /** Column and filter menus toggle several options in a row. Closing after
   *  each click turns three hides into three open-close round trips. */
  closeOnSelect?: boolean;
  /** What is waiting inside, on the trigger: «Pagos 5» in an application bar says it
   *  without opening the menu. Zero is not drawn. Not with `iconOnly`, where there is no
   *  label for it to belong to. */
  count?: number;
  /** The screen on view is inside this menu — an application bar's «here». */
  current?: boolean;
  /** `columns` lays the sections side by side: a big menu of an application bar, seen
   *  whole. Stacked on a phone. */
  layout?: "list" | "columns";
  /** Above the options, not one of them: who the account menu belongs to — the avatar, the
   *  name, the organization. Read, not pressed. */
  header?: ReactNode;
  /** The trigger's content in place of the icon and the label — a whole row («(AG) Ana
   *  Gutiérrez · Admin ⌃⌄») that opens the menu. It names the button by what it shows;
   *  `label` names the panel. */
  trigger?: ReactNode;
  /** Where the panel opens. Below by default (`align` picks the side); a trigger at the
   *  bottom of the window — the account at the foot of a sidebar — opens it above. */
  placement?: "bottom start" | "bottom end" | "top start" | "top end";
  /** The gap to the trigger, in pixels: a trigger inside a band clears the band's edge. */
  offset?: number;
  /** `-1`: `Tab` passes over the trigger. For one inside a field that has a key of its own. */
  tabIndex?: -1;
}) {
  const copy = useUiCopy();
  const { contains } = useFilter({ sensitivity: "base" });

  const byId = indexOptions(groups.flatMap((group) => group.options));

  const menu = (
    <MenuList
      label={label}
      groups={groups}
      width={width}
      layout={layout}
      foldable={searchPlaceholder === undefined}
      closeOnSelect={closeOnSelect}
      onAction={(key) => {
        const option = byId.get(String(key));
        option?.onSelect?.();
        onSelect?.(String(key));
      }}
      emptyText={emptyText ?? copy.menu.empty}
    />
  );

  return (
    <MenuTrigger>
      <AriaButton
        data-ui="menu.trigger"
        excludeFromTabOrder={tabIndex === -1}
        /* A drawn trigger is named by what it shows (WCAG 2.5.3); the panel keeps `label`. */
        aria-label={iconOnly && trigger === undefined ? label : undefined}
        data-emphasis={role}
        className={({ isPressed, isFocusVisible }) =>
          trigger !== undefined
            ? `flex w-full min-w-0 cursor-default items-center gap-2 rounded-control p-1.5 text-left outline-0 transition-colors duration-(--duration-instant) ${
                surface === "chrome"
                  ? "hover:bg-chrome-ink/10 data-pressed:bg-chrome-ink/10"
                  : "hover:bg-ink/6 data-pressed:bg-ink/6"
              } ${isFocusVisible ? "outline-2 -outline-offset-2 outline-primary" : ""}`
            : role === undefined
              ? menuTriggerClasses({
                  variant,
                  surface,
                  active,
                  current,
                  open: isPressed,
                  focusVisible: isFocusVisible,
                  iconOnly,
                })
              : `${buttonClasses(role, size, surface)} gap-1.5 ${
                  surface === "chrome"
                    ? "aria-expanded:bg-chrome-ink/12"
                    : "aria-expanded:bg-ink/6"
                }`
        }
      >
        {trigger !== undefined ? (
          trigger
        ) : (
          /* `title` on a span: React Aria's button does not forward it. */
          <span className="contents" title={title ?? (iconOnly ? label : undefined)}>
            {/* Without an icon, `iconOnly` used to draw an empty square. The chevron
              is the honest default: it says "there is more here". */}
            {Trigger === undefined ? (
              iconOnly ? (
                <ChevronDown className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
              ) : null
            ) : (
              <Trigger className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
            )}
            {iconOnly ? null : label}
            {iconOnly || count === undefined ? null : (
              <Count value={count} surface={surface} />
            )}
            {chevron && !iconOnly ? (
              <ChevronDown className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
            ) : null}
          </span>
        )}
      </AriaButton>
      <Popover
        placement={placement ?? (align === "end" ? "bottom end" : "bottom start")}
        offset={offset}
        className={layout === "columns" ? COLUMNS_WIDTH : WIDTH[width]}
      >
        {header === undefined ? null : (
          <div data-ui="menu.header" className="border-b border-line px-3 py-2.5">
            {header}
          </div>
        )}
        {searchPlaceholder === undefined ? (
          menu
        ) : (
          /* The search box stays at the top: in a menu of twenty-five entries,
             scrolling loses exactly the control that explains why only three are
             visible. It filters on label AND hint — half the entries of this
             product are told apart only by the hint. */
          <Autocomplete filter={contains}>
            <SearchField
              aria-label={searchPlaceholder}
              autoFocus
              className="border-b border-line px-2 pt-2 pb-2"
            >
              <Input
                placeholder={searchPlaceholder}
                className="h-(--size-control-sm) w-full rounded-control border border-line-strong bg-surface px-2.5 text-meta text-ink outline-0 placeholder:text-muted focus-visible:border-primary"
              />
            </SearchField>
            {menu}
          </Autocomplete>
        )}
      </Popover>
    </MenuTrigger>
  );
}

/**
 * The panel of a `Menu`: its groups and rows, and the submenus hanging from them. Internal —
 * it is not exported from the family — and separate from the trigger for two reasons: a
 * submenu is this same panel one level down, and a panel can be rendered on the server
 * without the trigger's popover, which is how the tests see the rows.
 */
export function MenuList({
  label,
  groups,
  onAction,
  closeOnSelect,
  emptyText,
  width = "md",
  layout = "list",
  foldable = true,
  autoFocus = false,
}: {
  label: string;
  groups: readonly MenuGroup[];
  onAction: (key: Key) => void;
  closeOnSelect: boolean;
  emptyText: string;
  width?: keyof typeof WIDTH;
  layout?: "list" | "columns";
  /** `false` shows every `collapsible` section open — under a search box. */
  foldable?: boolean;
  /** Focus the first row when it appears. A `MenuTrigger` does it by itself; a panel opened
   *  without one — the `ContextMenu` — asks for it. */
  autoFocus?: boolean;
}) {
  const sectionKey = (group: MenuGroup, index: number) => group.label ?? String(index);
  const folds = (group: MenuGroup) =>
    foldable && group.collapsible === true && group.label !== undefined;
  /* Which folded sections are open. One that holds something ticked starts open: otherwise
     what is set hides behind a chevron and you have to guess where. */
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        groups
          .filter(
            (group) =>
              folds(group) && group.options.some((option) => option.checked === true),
          )
          .map((group) => group.label!),
      ),
  );
  const act = (key: Key) => {
    const id = String(key);
    if (!id.startsWith(FOLD)) {
      onAction(key);
      return;
    }
    const section = id.slice(FOLD.length);
    setUnfolded((current) => {
      const next = new Set(current);
      if (!next.delete(section)) next.add(section);
      return next;
    });
  };

  /* Per panel: a submenu without icons does not inherit its parent's mark column. A section's
     icon sits in that column too, so its title starts where its rows' text does. */
  const hasMarks = groups.some(
    (group) =>
      (group.label !== undefined && group.icon !== undefined) ||
      group.options.some(
        (option) => option.checked !== undefined || option.icon !== undefined,
      ),
  );
  const hasHints = groups.some((group) =>
    group.options.some((option) => option.hint !== undefined),
  );

  /** Its label names a thing, not a stretch of rows: in ink, from the panel's start. */
  const strong = (group: MenuGroup) => group.nested === true || group.status !== undefined;

  const row = (option: MenuOption, indent: "none" | "fold" | "line" = "none") => {
    const Icon = option.icon;
    const opens = option.items !== undefined;
    const checked = !opens && option.checked === true;
    return (
      <MenuItem
        key={option.id}
        id={option.id}
        textValue={[
          option.label,
          option.note === undefined ? undefined : `(${option.note})`,
          option.hint,
        ]
          .filter(Boolean)
          .join(" ")}
        isDisabled={option.disabled}
        {...(option.href === undefined || opens
          ? {}
          : {
              href: option.href,
              ...(option.target === undefined
                ? {}
                : { target: option.target, rel: "noreferrer" }),
            })}
        data-ui="menu.item"
        className={`flex cursor-default rounded-ui-option ${
          indent === "line"
            ? "relative ml-4 before:absolute before:inset-y-0 before:-left-1.5 before:w-px before:bg-line-strong"
            : "w-full"
        } ${
          hasHints ? "items-start py-1.5" : "items-center py-1"
        } gap-2 ${indent === "fold" ? "pr-2 pl-(--spacing-indent)" : "px-2"} text-left outline-0 transition-colors duration-(--duration-instant) ${
          option.danger === true
            ? "data-focused:bg-danger/10"
            : "data-focused:bg-ui-option-active data-open:bg-ui-option-active"
        } disabled:opacity-45`}
      >
        {/* The mark column exists only when some option carries an icon
            or a checked state, and then for every row, so toggling one
            does not shift the text. */}
        {hasMarks ? (
          <span
            className={`${hasHints ? "mt-0.5" : ""} flex size-(--size-icon-sm) shrink-0 items-center justify-center`}
          >
            {checked ? (
              <Check
                className="size-(--size-icon-sm) text-primary"
                strokeWidth={2.5}
                aria-hidden
              />
            ) : Icon !== undefined ? (
              <Icon
                className={`size-(--size-icon-sm) ${option.danger === true ? "text-danger" : "text-muted"}`}
                strokeWidth={2}
                aria-hidden
              />
            ) : null}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span
              className={`truncate text-meta ${
                option.danger === true
                  ? "text-danger"
                  : checked
                    ? "font-medium text-ink"
                    : "text-ink"
              }`}
            >
              {option.label}
              {option.note === undefined ? null : (
                <>
                  {" "}
                  <span className="font-normal text-muted">({option.note})</span>
                </>
              )}
            </span>
            {option.badge === undefined ? null : typeof option.badge === "number" ? (
              <span className="ml-auto flex shrink-0">
                <Count value={option.badge} />
              </span>
            ) : typeof option.badge === "string" ? (
              <span className="inline-flex shrink-0 items-center rounded-pill border border-warn/30 bg-warn/10 px-2 py-0.5 text-micro text-warn">
                {option.badge}
              </span>
            ) : (
              <span className="ml-auto shrink-0">{option.badge}</span>
            )}
          </span>
          {option.hint === undefined ? null : (
            <span className="mt-0.5 block truncate text-micro text-muted">{option.hint}</span>
          )}
        </span>
        {/* React Aria links the `Keyboard` slot to the row (aria-describedby), so the
            shortcut is heard as well as seen. Mono and muted: it is a reference, not a
            label competing with the verb. */}
        {option.shortcut === undefined ? null : (
          <Keyboard className="shrink-0 self-center pl-3 font-mono text-micro text-muted">
            {option.shortcut}
          </Keyboard>
        )}
        {/* The chevron is what tells a row that OPENS from one that RUNS — without it,
            a click on «Imprimir» that prints nothing reads as broken. */}
        {opens ? (
          <ChevronRight
            className="size-(--size-icon-sm) shrink-0 self-center text-muted"
            strokeWidth={2}
            aria-hidden
          />
        ) : null}
      </MenuItem>
    );
  };

  return (
    <AriaMenu
      data-ui="menu"
      aria-label={label}
      shouldCloseOnSelect={closeOnSelect}
      autoFocus={autoFocus ? ("first" as const) : undefined}
      onAction={act}
      renderEmptyState={() => (
        <p className="px-3 py-3 text-meta text-muted italic">{emptyText}</p>
      )}
      className={`max-h-[inherit] overflow-y-auto p-1 outline-0 ${
        layout === "columns" ? "flex flex-col sm:flex-row sm:items-stretch" : ""
      }`}
    >
      {groups.map((group, gi) => {
        const key = sectionKey(group, gi);
        const folding = folds(group);
        const open = !folding || unfolded.has(key);
        if (group.inline === true) {
          /* One row: the label, then each option as an icon toggle. They are still menu
             items — the arrows walk them and Enter picks — only laid side by side. */
          return (
            <MenuSection
              key={key}
              data-ui="menu.section"
              data-inline
              /* A choice of one: each mark is a `menuitemradio`, and the chosen one is
                 `aria-checked` — the tint alone told a screen reader nothing. */
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={group.options
                .filter((option) => option.checked === true)
                .map((option) => option.id)}
              className={`${SECTION[layout]} flex items-center gap-1 px-2 py-1`}
            >
              {group.label === undefined ? null : (
                <Header className="min-w-0 flex-1 truncate text-meta text-ink">
                  {group.label}
                </Header>
              )}
              {group.options.map((option) => {
                const Icon = option.icon;
                return (
                  <MenuItem
                    key={option.id}
                    id={option.id}
                    textValue={option.label}
                    aria-label={option.label}
                    isDisabled={option.disabled}
                    /* Picking a theme shows it at once: the menu stays to compare. */
                    shouldCloseOnSelect={false}
                    data-ui="menu.item"
                    data-checked={option.checked === true ? true : undefined}
                    className={`flex size-(--size-control-sm) shrink-0 cursor-default items-center justify-center rounded-control outline-0 transition-colors duration-(--duration-instant) data-focused:bg-ui-option-active ${
                      option.checked === true
                        ? "bg-ink/8 text-ink inset-ring inset-ring-line-strong"
                        : "text-muted"
                    }`}
                  >
                    <span title={option.label} className="contents">
                      {Icon === undefined ? (
                        <span className="text-micro">{option.label}</span>
                      ) : (
                        <Icon className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
                      )}
                    </span>
                  </MenuItem>
                );
              })}
            </MenuSection>
          );
        }
        return (
          <MenuSection
            key={key}
            data-ui="menu.section"
            className={`${SECTION[layout]} ${
              /* A title with its state needs its width: the column takes its own. */
              layout === "columns" && group.status !== undefined ? "sm:flex-auto" : ""
            }`}
          >
            {group.label === undefined ? null : folding ? (
              /* A folded section is a ROW you press — it is the door to the options, so it
               reads as one (ink, the row's size) and says how many wait behind it. The
               chevron points down and turns: a submenu's points to the side. */
              <MenuItem
                id={`${FOLD}${key}`}
                textValue={group.label}
                shouldCloseOnSelect={false}
                aria-expanded={open}
                data-ui="menu.fold"
                className="flex w-full cursor-default items-center gap-2 rounded-ui-option px-2 py-1 text-left outline-0 transition-colors duration-(--duration-instant) data-focused:bg-ui-option-active"
              >
                {group.icon !== undefined ? (
                  <group.icon
                    className="size-(--size-icon-sm) shrink-0 text-muted"
                    strokeWidth={2}
                    aria-hidden
                  />
                ) : hasMarks ? (
                  <span className="size-(--size-icon-sm) shrink-0" aria-hidden />
                ) : null}
                <span className="min-w-0 flex-1 truncate text-meta font-semibold text-ink">
                  {group.label}
                </span>
                {open ? null : <Count value={group.options.length} aria-hidden />}
                <ChevronDown
                  className={`size-(--size-icon-sm) shrink-0 text-muted transition-transform duration-(--duration-instant) ${
                    open ? "rotate-180" : ""
                  }`}
                  strokeWidth={2}
                  aria-hidden
                />
              </MenuItem>
            ) : (
              /* Same skeleton as the row: the label sits on the text column, its icon on the
               mark column. A step above the rows — semibold — and still quieter than them:
               it names the block, it is not one more thing to choose. */
              <Header
                className={`flex items-center gap-2 px-2 pt-1.5 pb-1 ${
                  strong(group)
                    ? "text-meta font-semibold text-ink"
                    : "text-micro font-semibold text-muted"
                }`}
              >
                {group.icon !== undefined ? (
                  <group.icon
                    className="size-(--size-icon-sm) shrink-0"
                    strokeWidth={2}
                    aria-hidden
                  />
                ) : hasMarks && !strong(group) ? (
                  <span className="size-(--size-icon-sm) shrink-0" aria-hidden />
                ) : null}
                <span className="min-w-0 flex-1 truncate">{group.label}</span>
                {group.status === undefined ? null : (
                  <Tag tone={group.status.tone}>{group.status.label}</Tag>
                )}
              </Header>
            )}
            {(open ? group.options : []).flatMap((one) => {
              const indent =
                group.nested === true && group.label !== undefined
                  ? "line"
                  : folding
                    ? "fold"
                    : "none";
              const item =
                one.items === undefined ? (
                  row(one, indent)
                ) : (
                  <SubmenuTrigger key={one.id}>
                    {row(one, indent)}
                    <Popover
                      offset={SUBMENU_OFFSET}
                      crossOffset={SUBMENU_CROSS_OFFSET}
                      className={WIDTH[width]}
                    >
                      <MenuList
                        label={one.label}
                        groups={[{ options: [...one.items] }]}
                        onAction={onAction}
                        closeOnSelect={closeOnSelect}
                        emptyText={emptyText}
                        width={width}
                      />
                    </Popover>
                  </SubmenuTrigger>
                );
              return one.divider === true
                ? [
                    <Separator
                      key={`${one.id}-divider`}
                      className="my-1 h-px border-0 bg-line"
                    />,
                    item,
                  ]
                : [item];
            })}
          </MenuSection>
        );
      })}
    </AriaMenu>
  );
}
