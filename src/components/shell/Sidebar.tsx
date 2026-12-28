"use client";

import { type BrandLogo, BrandMark } from "@sincpro/web-ui/components/shell/brandMark";
import {
  SearchEntry,
  type SearchEntryProps,
} from "@sincpro/web-ui/components/shell/SearchEntry";
import { useSidebarDrawer } from "@sincpro/web-ui/components/shell/sidebarDrawer";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { SurfaceProvider, useSurface } from "@sincpro/web-ui/foundations/surface";
import { useTheme } from "@sincpro/web-ui/foundations/theme";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Menu, type MenuGroup, type MenuOption } from "@sincpro/web-ui/primitives/menu/Menu";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/toastContext";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { writeClipboard } from "@sincpro/web-ui/primitives/value/writeClipboard";
import { ChevronsUpDown, type LucideIcon, Monitor, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  SIDEBAR — the whole chrome of a back office, in one column.
 *
 *      ┌──────────────────────┐
 *      │ ◆ Colegio            │   ← the product
 *      │ (AG) Ana Gutiérrez   │   ← who I am
 *      │      Tesorería       │
 *      │ ⌕ Buscar…        ⌘K  │   ← the way into the palette
 *      ├──────────────────────┤
 *      │ ▾ Socios             │   ← the navigation (a `NavigationTree`):
 *      │     Padrón       12  │     it scrolls on its own
 *      │ ▌   Cuotas        4  │
 *      │ ▸ Cursos             │
 *      ├──────────────────────┤
 *      │ (AG) Ana Gutiérrez ⌃⌄ 🔔│   ← the account: pinned to the bottom, a button
 *      │      Tesorería       │     that opens its menu — who I am, the theme,
 *      └──────────────────────┘     change the password, view the site, sign out
 *
 *  ── The account at the foot, as a menu ──────────────────────────────
 *
 *  `account="menu"` (the default) puts the person where the way out is: the avatar, the name
 *  and the role are ONE button at the bottom, and its menu holds what is done with the account
 *  — with a header saying whose it is and, with `theme`, the palette as one row of marks. The
 *  bell (`bell`) sits beside it: what asks for the person, next to the person. The column's
 *  top is left to the product and the search. `account="list"` keeps the earlier layout — the
 *  person under the product and the verbs listed at the bottom.
 *
 *  When an application has no bar on top, the three answers the `TopBar` gives
 *  — which product, where I can go, who I am and how I leave — have to live
 *  here, each where the eye looks for it: the product at the top-left, the
 *  map in the middle, the way out at the bottom. It goes in `AppFrame`'s
 *  `sidebar` with no `menu`: the frame makes it as tall as the window, and on
 *  a phone opens this same column as a drawer.
 *
 *  The navigation is a slot and not data: it is a `NavigationTree` (modules,
 *  screens, counts, the current one marked), and an application with a map of
 *  its own puts that instead. The account's actions ARE data — three or four
 *  verbs drawn the same way in every product.
 *
 *  ── In the brand's colour: the chrome surface ───────────────────────
 *
 *  With no bar on top the sidebar IS the application's chrome, and a product
 *  whose chrome is its navy wants it there (`AppFrame sidebarSurface="chrome"`).
 *  It reads the surface from its frame, as everything hung in the `TopBar`
 *  does, and hands it down: the tree, the counts and the avatar inside follow
 *  without being told. Still ONE dark band per screen — the sidebar takes the
 *  bar's place, it does not add a second one beside it.
 * ==================================================================== */

export type SidebarAction = {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** A link instead of an action — «Ver el sitio». It is followed, not reported. */
  href?: string;
  /** The link opens in another tab; a screen reader is told so. */
  external?: boolean;
  /** Choosing it copies this text — «Copiar código de soporte CR-00CED9» — and is reported
   *  too, so the application can say «Copiado». */
  copy?: string;
  /** A hairline above it in the account menu: «Salir» apart from the rest. */
  apart?: boolean;
  /** It ends something — «Salir», «Cerrar todas las sesiones»: in the danger tone. */
  danger?: boolean;
};

export type SidebarProps = {
  /** The product, at the top: its name and its mark — an icon, or its logo: the URL of an
   *  image, or an inline `<svg>` that paints with the tokens and so follows theme and surface. */
  brand?: {
    label: string;
    icon?: LucideIcon;
    logo?: BrandLogo;
    /** A word beside the name — the plan, the environment: «Avanzado», «Pruebas». */
    badge?: string;
  };
  /** Who is signed in. `detail` is the role under the name; `org` names whose account it is,
   *  in the menu's header. */
  user?: { name: string; detail?: string; avatar?: string; org?: string };
  /** `menu` (default): the person at the bottom, a button that opens the account's menu.
   *  `list`: the person at the top and the account's verbs listed at the bottom. */
  account?: "menu" | "list";
  /** The theme (system / light / dark) as one row of the account menu. */
  theme?: boolean;
  /** Beside the person — at the foot with `account="menu"`, beside the name on top with
   *  `"list"`: the notifications (`SystrayButton`, `Notifications`). */
  bell?: ReactNode;
  /** «Buscar…  ⌘K» under the product and the user: the application's palette, made visible.
   *  `onSearch` opens it; the palette keeps listening for its own key. */
  search?: Omit<SearchEntryProps, "layout" | "surface">;
  /** The navigation: a `NavigationTree`. It scrolls; the top and the bottom stay. */
  children: ReactNode;
  /** The account, pinned to the bottom: change the password, view the site, sign out. */
  actions?: readonly SidebarAction[];
  /** An action without `href` was chosen. */
  onAction?: (id: string) => void;
  /** Anything else at the very bottom: a `ThemeSwitcher`, the version. */
  footer?: ReactNode;
  /** `chrome` wears the brand's colour. By default the frame's `sidebarSurface`. */
  surface?: Surface;
};

/* Each surface's colours in one place: the column is ONE surface, and a row drawn with the
   other palette is the bug the surface context exists to prevent. The hairlines are ink at a
   low alpha on the chrome: `chrome-edge` is the chrome itself on light, an invisible line. */
const SKIN = {
  canvas: {
    root: "",
    ink: "text-ink",
    muted: "text-muted",
    mark: "text-primary",
    line: "border-line",
    row: "text-ink hover:bg-ink/6 focus-visible:outline-primary",
    /* «Salir» in the danger tone: the word is what warns, the colour helps. */
    danger: "text-danger hover:bg-danger/10 focus-visible:outline-primary",
  },
  chrome: {
    root: "bg-chrome",
    ink: "text-chrome-ink",
    muted: "text-chrome-muted",
    mark: "text-chrome-link",
    line: "border-chrome-ink/12",
    row: "text-chrome-ink hover:bg-chrome-ink/10 focus-visible:outline-chrome-link",
    danger: "text-chrome-bad hover:bg-chrome-bad/10 focus-visible:outline-chrome-link",
  },
} as const;

type Skin = (typeof SKIN)[Surface];

const ROW =
  "flex h-(--size-control-sm) w-full min-w-0 cursor-pointer items-center gap-2 rounded-control px-2 text-meta no-underline transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:-outline-offset-2";

function Brand({
  brand,
  skin,
  surface,
}: {
  brand: NonNullable<SidebarProps["brand"]>;
  skin: Skin;
  surface: "canvas" | "chrome";
}) {
  const Icon = brand.icon;
  return (
    <div data-ui="sidebar.brand" className="flex min-w-0 items-center gap-2 px-4 pt-4 pb-2">
      {brand.logo === undefined ? (
        Icon === undefined ? null : (
          <Icon
            className={`size-(--size-icon-lg) shrink-0 ${skin.mark}`}
            strokeWidth={1.75}
            aria-hidden
          />
        )
      ) : (
        <BrandMark logo={brand.logo} className="size-(--size-control-md) shrink-0" />
      )}
      <span className={`min-w-0 truncate text-lead font-semibold ${skin.ink}`}>
        {brand.label}
      </span>
      {brand.badge === undefined ? null : <Tag surface={surface}>{brand.badge}</Tag>}
    </div>
  );
}

function User({ user, skin }: { user: NonNullable<SidebarProps["user"]>; skin: Skin }) {
  return (
    <div data-ui="sidebar.user" className="flex min-w-0 items-center gap-2 px-4 py-2">
      <Avatar name={user.name} size="md" src={user.avatar} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={`truncate text-meta ${skin.ink}`}>{user.name}</span>
        {user.detail === undefined ? null : (
          <span className={`truncate text-micro ${skin.muted}`}>{user.detail}</span>
        )}
      </span>
    </div>
  );
}

/** What choosing an account action does, in the list and in the menu alike: copy what it
 *  carries, report it, and fold the drawer it was chosen in. A copy that did not reach the
 *  clipboard is said here: the application hears what was chosen, and not whether it copied. */
function useAccountAction(onAction: ((id: string) => void) | undefined) {
  const copy = useUiCopy();
  const drawer = useSidebarDrawer();
  const toast = useToastIfAny();
  return async (action: SidebarAction) => {
    const copied = action.copy === undefined ? undefined : writeClipboard(action.copy);
    onAction?.(action.id);
    drawer?.close();
    if ((await copied) === "failed") {
      toast?.show({ message: copy.copyable.failed, tone: "bad", key: "sidebar.copy" });
    }
  };
}

function Action({
  action,
  skin,
  onAction,
}: {
  action: SidebarAction;
  skin: Skin;
  onAction?: (id: string) => void;
}) {
  const copy = useUiCopy();
  const choose = useAccountAction(onAction);
  const Icon = action.icon;
  const row = `${ROW} ${action.danger === true ? skin.danger : skin.row}`;
  const content = (
    <>
      {Icon === undefined ? null : (
        <Icon
          className={`size-(--size-icon-md) shrink-0 ${action.danger === true ? "" : skin.muted}`}
          strokeWidth={2}
          aria-hidden
        />
      )}
      <span className="min-w-0 truncate">{action.label}</span>
    </>
  );
  if (action.href !== undefined) {
    return (
      <a
        href={action.href}
        className={row}
        target={action.external === true ? "_blank" : undefined}
        rel={action.external === true ? "noreferrer" : undefined}
      >
        {content}
        {action.external === true ? (
          <span className="sr-only">{` (${copy.field.newTab})`}</span>
        ) : null}
      </a>
    );
  }
  return (
    <button type="button" className={row} onClick={() => void choose(action)}>
      {content}
    </button>
  );
}

/** Who the person is, as the account row and the menu's header draw it. */
function Who({
  user,
  skin,
  line,
}: {
  user: NonNullable<SidebarProps["user"]>;
  skin: Pick<Skin, "ink" | "muted">;
  line: string | undefined;
}) {
  return (
    <>
      <Avatar name={user.name} size="md" decorative src={user.avatar} />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className={`truncate text-meta font-medium ${skin.ink}`}>{user.name}</span>
        {line === undefined ? null : (
          <span className={`truncate text-micro ${skin.muted}`}>{line}</span>
        )}
      </span>
    </>
  );
}

/** The account at the foot: one button — the person — that opens what is done with the
 *  account, the bell beside it. */
function Account({
  user,
  actions,
  onAction,
  theme,
  bell,
  skin,
  surface,
}: {
  user: NonNullable<SidebarProps["user"]>;
  actions: readonly SidebarAction[];
  onAction: ((id: string) => void) | undefined;
  theme: boolean;
  bell: ReactNode;
  skin: Skin;
  surface: Surface;
}) {
  const copy = useUiCopy();
  const choose = useAccountAction(onAction);
  const { theme: chosen, setTheme } = useTheme();
  const option = (action: SidebarAction): MenuOption => ({
    id: action.id,
    label: action.label,
    ...(action.icon === undefined ? {} : { icon: action.icon }),
    ...(action.apart === true ? { divider: true } : {}),
    ...(action.danger === true ? { danger: true } : {}),
    /* A link stays a link: the row is an `<a>` (new tab, the router, «copy link»). */
    ...(action.href === undefined
      ? {}
      : {
          href: action.href,
          ...(action.external === true ? { target: "_blank" as const } : {}),
        }),
    ...(action.href === undefined || action.external !== true
      ? {}
      : { hint: copy.field.newTab }),
    onSelect: () => {
      if (action.href === undefined) void choose(action);
    },
  });
  const groups: MenuGroup[] = [
    ...(theme
      ? [
          {
            label: copy.theme.label,
            inline: true,
            options: (
              [
                ["light", copy.theme.light, Sun],
                ["dark", copy.theme.dark, Moon],
                ["system", copy.theme.system, Monitor],
              ] as const
            ).map(([value, label, icon]) => ({
              id: `\u0000theme:${value}`,
              label,
              icon,
              checked: chosen === value,
              onSelect: () => setTheme(value),
            })),
          },
        ]
      : []),
    ...(actions.length === 0 ? [] : [{ options: actions.map(option) }]),
  ];
  return (
    <div data-ui="sidebar.me" className="flex min-w-0 items-center gap-1">
      <div className="min-w-0 flex-1">
        <Menu
          label={copy.shell.account}
          groups={groups}
          surface={surface === "chrome" ? "chrome" : "canvas"}
          placement="top start"
          header={
            <span className="flex min-w-0 items-center gap-2">
              <Who
                user={user}
                skin={{ ink: "text-ink", muted: "text-muted" }}
                line={user.org ?? user.detail}
              />
            </span>
          }
          trigger={
            <>
              <Who user={user} skin={skin} line={user.detail} />
              <ChevronsUpDown
                className={`size-(--size-icon-sm) shrink-0 ${skin.muted}`}
                strokeWidth={2}
                aria-hidden
              />
            </>
          }
        />
      </div>
      {bell}
    </div>
  );
}

/** The whole chrome of a back office in one column: the product, who one is, the search, the
 *  menu. */
export function Sidebar({
  brand,
  user,
  search,
  children,
  actions,
  onAction,
  footer,
  surface,
  account = "menu",
  theme = false,
  bell,
}: SidebarProps) {
  const copy = useUiCopy();
  const drawnOn = useSurface(surface);
  const skin = SKIN[drawnOn];
  /* The person goes to the foot as a menu only when there is a person AND something to put
     in it: verbs and no user stay listed, and a person with nothing to choose stays a name —
     a button that opens «nothing matches» is a door to an empty room. */
  const asMenu =
    account === "menu" && user !== undefined && ((actions?.length ?? 0) > 0 || theme);
  const head = brand !== undefined || (user !== undefined && !asMenu) || search !== undefined;
  const foot =
    asMenu || (actions !== undefined && actions.length > 0) || footer !== undefined;
  return (
    <SurfaceProvider value={drawnOn}>
      <div
        data-ui="sidebar"
        data-surface={drawnOn}
        className={`flex h-full min-h-0 min-w-0 flex-col ${skin.root}`}
      >
        {head ? (
          <div className={`shrink-0 border-b pb-2 ${skin.line}`}>
            {brand === undefined ? null : (
              <Brand
                brand={brand}
                skin={skin}
                surface={drawnOn === "chrome" ? "chrome" : "canvas"}
              />
            )}
            {user === undefined || asMenu ? null : (
              <div className="flex min-w-0 items-center pr-2">
                <div className="min-w-0 flex-1">
                  <User user={user} skin={skin} />
                </div>
                {bell}
              </div>
            )}
            {search === undefined ? null : (
              <div data-ui="sidebar.search" className="px-2 pt-2">
                <SearchEntry {...search} />
              </div>
            )}
          </div>
        ) : null}
        <div
          data-ui="sidebar.nav"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
        {foot ? (
          <div
            data-ui="sidebar.account"
            className={`flex shrink-0 flex-col gap-2 border-t p-2 ${skin.line}`}
          >
            {asMenu ? (
              <>
                {footer}
                <Account
                  user={user}
                  actions={actions ?? []}
                  onAction={onAction}
                  theme={theme}
                  bell={bell}
                  skin={skin}
                  surface={drawnOn}
                />
              </>
            ) : actions === undefined || actions.length === 0 ? null : (
              <ul aria-label={copy.shell.account} className="flex flex-col gap-px">
                {actions.map((action) => (
                  <li
                    key={action.id}
                    className={
                      action.apart === true ? `mt-1 border-t pt-1 ${skin.line}` : undefined
                    }
                  >
                    <Action action={action} skin={skin} onAction={onAction} />
                  </li>
                ))}
              </ul>
            )}
            {asMenu ? null : footer}
          </div>
        ) : null}
      </div>
    </SurfaceProvider>
  );
}
