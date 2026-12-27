"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

export type PortalNavItem = {
  key: string;
  label: string;
  /** Its name in one word, for a phone's bar (`BottomBar`): «Pagar» for «Mis mensualidades».
   *  Everywhere else it is `label`. */
  short?: string;
  /** A real address: the menu works server-rendered, before and without JS. */
  href: string;
  icon?: LucideIcon;
  /** How many are waiting there: «3» unpaid fees, «1» new message. Zero is not drawn. */
  count?: number;
};

export type PortalNavSection = {
  /** «Mi cuenta», «Comunidad». Absent for a first section without a heading. */
  title?: string;
  items: readonly PortalNavItem[];
};

export type PortalNavLink = {
  href: string;
  className: string;
  "aria-current"?: "page";
  children: ReactNode;
};

export type PortalNavProps = {
  sections: readonly PortalNavSection[];
  /** The `key` of the page the person is on. */
  current?: string;
  /** The person, at the top: their face, their name, a line under it («Socio 0412»). */
  person?: { name: string; avatar?: string; detail?: string };
  /** What the menu is, said: «Mi portal». */
  label?: string;
  /** The application's own link (Next's `Link`), with the props it must pass on. */
  renderLink?: (link: PortalNavLink) => ReactNode;
};

/**
 * A portal's side menu, INSIDE a site's page: the person at the top, sections with their
 * headings, items with icons and counts, the current one marked — and on a phone, folded
 * into one button.
 *
 * Context: `Sidebar` is the whole chrome of a back office (full height, in `AppFrame`) and
 * `NavigationTree` a tree of modules; neither sits in a public site's column. This one is
 * plain links (`href`, `aria-current="page"`), so the server renders it whole and it works
 * before hydration; the fold is the only thing that needs JS, and closed it hides only on a
 * phone — from `md` up the menu is always there.
 */
export function PortalNav({ sections, current, person, label, renderLink }: PortalNavProps) {
  const copy = useUiCopy();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const name = label ?? copy.portalNav.label;
  const currentLabel = sections
    .flatMap((section) => section.items)
    .find((item) => item.key === current)?.label;

  const link = (item: PortalNavItem) => {
    const here = item.key === current;
    const Icon = item.icon;
    const children = (
      <>
        {Icon === undefined ? null : (
          <Icon aria-hidden strokeWidth={2} className="size-(--size-icon-md) shrink-0" />
        )}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.count === undefined || item.count <= 0 ? null : <Count value={item.count} />}
      </>
    );
    const props: PortalNavLink = {
      href: item.href,
      className: `flex min-h-(--size-control-md) items-center gap-2.5 rounded-control px-2.5 text-meta no-underline transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-primary ${
        here ? "bg-primary/8 font-semibold text-primary" : "text-ink hover:bg-ink/4"
      }`,
      ...(here ? { "aria-current": "page" as const } : {}),
      children,
    };
    return renderLink === undefined ? <a {...props} /> : renderLink(props);
  };

  return (
    <nav data-ui="portal-nav" aria-label={name} className="flex min-w-0 flex-col gap-2">
      {person === undefined ? null : (
        <div
          data-ui="portal-nav.person"
          className="flex min-w-0 items-center gap-3 px-2.5 py-2"
        >
          <Avatar name={person.name} size="xl" src={person.avatar} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-body font-semibold text-ink">{person.name}</span>
            {person.detail === undefined ? null : (
              <span className="truncate text-micro text-muted">{person.detail}</span>
            )}
          </div>
        </div>
      )}
      {/* On a phone the menu is one button that says where the person is. */}
      <button
        type="button"
        data-ui="portal-nav.toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((was) => !was)}
        className="flex min-h-(--size-control-md) items-center justify-between gap-2 rounded-control border border-line px-3 text-meta font-medium text-ink focus-visible:outline-2 focus-visible:outline-primary md:hidden"
      >
        <span className="truncate">{currentLabel ?? name}</span>
        <ChevronDown
          aria-hidden
          className={`size-(--size-icon-md) shrink-0 transition-transform duration-(--duration-quick) ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={listId}
        data-ui="portal-nav.sections"
        className={`flex-col gap-4 md:flex ${open ? "flex" : "hidden"}`}
      >
        {sections.map((section, at) => (
          <div key={section.title ?? at} className="flex flex-col gap-0.5">
            {section.title === undefined ? null : (
              <h2 className="px-2.5 pb-1 text-micro font-semibold text-muted uppercase">
                {section.title}
              </h2>
            )}
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => (
                <li key={item.key}>{link(item)}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
