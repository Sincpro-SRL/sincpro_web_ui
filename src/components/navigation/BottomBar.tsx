"use client";

import type {
  PortalNavItem,
  PortalNavLink,
  PortalNavSection,
} from "@sincpro/web-ui/components/navigation/PortalNav";
import { TILE_GRID, tileBox, TileFace } from "@sincpro/web-ui/components/navigation/tile";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Dialog } from "@sincpro/web-ui/primitives/dialog/Dialog";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import { LayoutGrid, type LucideIcon } from "lucide-react";
import { type MouseEvent, type ReactNode, useState } from "react";

export type BottomBarProps = {
  /** Every place, as `PortalNav` takes them. */
  sections: readonly PortalNavSection[];
  /** The `key`s of the ones in the bar, at most four: what people come for. The rest — and these
   *  too — wait in «Menú». By default the first four. */
  shown?: readonly string[];
  /** The `key` of the page the person is on. */
  current?: string;
  /** What the bar is, said: «Mi portal». */
  label?: string;
  /** The application's own link (Next's `Link`), with the props it must pass on. */
  renderLink?: (link: PortalNavLink, item: PortalNavItem) => ReactNode;
  /** Under the places of «Menú»: the tour, signing out. */
  children?: ReactNode;
};

/** What a bar holds beside «Menú»: five targets are what a phone's width gives a thumb. */
const MOST = 4;

/** The places a phone's screen shows at once: four rows of three. */
const ONE_SCREEN = 12;

/**
 * The bar of a phone's application: the places people come for under the thumb, and every place,
 * in squares, behind the last button.
 *
 * Context: a portal's menu on a phone was a strip that scrolled sideways — half of it off the
 * screen, with nothing saying so — or a list folded at the top, the farthest place from the
 * thumb. Whoever pays a fee once a month does not learn a menu: they know the bar every
 * application on their phone has.
 *
 * It is stuck to the bottom as the LAST thing of the page, so it reserves its own room and never
 * covers the end. Its places are links (`href`), written by the server. It does not decide where it
 * is drawn, the page says it: `<ByScreen phone={<BottomBar … />} desktop={<PortalNav … />} />`.
 */
export function BottomBar({
  sections,
  shown,
  current,
  label,
  renderLink,
  children,
}: BottomBarProps) {
  const copy = useUiCopy();
  const [open, setOpen] = useState(false);
  const all = sections.flatMap((section) => section.items);
  const inBar = (
    shown === undefined
      ? all
      : shown.flatMap((key) => all.find((item) => item.key === key) ?? [])
  ).slice(0, MOST);
  /* What a screen holds goes together, as on the phone's own home: five headings with two places
     each scrolled for nothing. Past that, the headings are how a place is found. */
  const groups: readonly PortalNavSection[] =
    all.length > ONE_SCREEN ? sections : [{ items: all }];
  const elsewhere = current !== undefined && !inBar.some((item) => item.key === current);
  const link = (item: PortalNavItem, className: string, content: ReactNode) => {
    const props: PortalNavLink = {
      href: item.href,
      className,
      ...(item.key === current ? { "aria-current": "page" as const } : {}),
      children: content,
    };
    return renderLink === undefined ? <a {...props} /> : renderLink(props, item);
  };
  const closeOnLink = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("a[href]") !== null) setOpen(false);
  };
  return (
    <div data-ui="bottom-bar" className="sticky bottom-0 z-30 mt-auto print:hidden">
      <nav
        aria-label={label ?? copy.portalNav.label}
        className="grid auto-cols-fr grid-flow-col border-t border-line-strong bg-surface px-1 pt-1 safe-bottom"
      >
        {inBar.map((item) => (
          <div key={item.key} className="min-w-0">
            {link(
              item,
              place(item.key === current),
              <PlaceFace
                label={item.short ?? item.label}
                icon={item.icon ?? LayoutGrid}
                count={item.count}
              />,
            )}
          </div>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className={place(elsewhere)}
        >
          <PlaceFace label={copy.navigation.menu} icon={LayoutGrid} />
        </button>
      </nav>
      <Dialog open={open} title={copy.navigation.menu} onClose={() => setOpen(false)}>
        <div
          className="@container/tiles flex min-w-0 flex-col gap-4"
          onClickCapture={closeOnLink}
        >
          {groups.map((section, at) => (
            <section
              key={section.title ?? at}
              aria-label={section.title}
              className="flex flex-col gap-1"
            >
              {section.title === undefined ? null : (
                <h3 className="px-1.5 text-micro font-semibold text-muted">
                  {section.title}
                </h3>
              )}
              <ul className={TILE_GRID}>
                {section.items.map((item) => (
                  <li key={item.key} className="min-w-0">
                    {link(
                      item,
                      tileBox("canvas", item.key === current),
                      <TileFace
                        label={item.label}
                        icon={item.icon}
                        count={item.count}
                        here={item.key === current}
                        surface="canvas"
                      />,
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {children}
        </div>
      </Dialog>
    </div>
  );
}

/** A place of the bar: the whole column is the target. */
function place(here: boolean): string {
  return `relative flex min-h-12 w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-control px-1 no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
    here ? "font-semibold text-primary" : "font-medium text-muted"
  }`;
}

function PlaceFace({
  label,
  icon: Icon,
  count,
}: {
  label: string;
  icon: LucideIcon;
  count?: number;
}) {
  return (
    <>
      <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
      <span className="w-full truncate text-center text-micro">{label}</span>
      {count === undefined || count <= 0 ? null : (
        <span className="absolute top-0 left-1/2 flex translate-x-2">
          <Count value={count} max={99} solid tone="bad" />
        </span>
      )}
    </>
  );
}
