"use client";

import type { NavItem } from "@sincpro/web-ui/components/navigation/navItem";
import { TILE_GRID, tileBox, TileFace } from "@sincpro/web-ui/components/navigation/tile";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import { ChevronLeft } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";

/** What waits inside: a module's own count, or the sum of its screens'. */
function waiting(item: NavItem): number | undefined {
  if (item.count !== undefined || item.children === undefined) return item.count;
  return item.children.reduce((sum, child) => sum + (waiting(child) ?? 0), 0);
}

/** Whether the screen on view is this one, or one inside it. */
function holds(item: NavItem, id: string | undefined): boolean {
  if (id === undefined) return false;
  return item.id === id || (item.children ?? []).some((child) => holds(child, id));
}

export type NavigationTilesProps = {
  /** The same items a `NavigationTree` takes. */
  items: readonly NavItem[];
  /** The id of the screen on view. */
  current?: string;
  /** A screen was chosen. A module only opens, in place. */
  onNavigate?: (id: string) => void;
  /** The accessible name. By default, the copy table's name for a module's menus. */
  label?: string;
};

/**
 * An application's places as the squares of a phone's home: press one to go, press a module to
 * see its own.
 *
 * Context: on a phone the menu was the desk's tree in a drawer — rows of 30 px, modules folded
 * behind a chevron as wide as a finger. The thumb knows another drawing: a grid of squares, each
 * with its picture, and a folder that opens where it was. It takes the tree's `items`, `current`
 * and `onNavigate`, so an application writes its menu once and says who draws it on each screen:
 *
 *     <AppFrame
 *       sidebar={<NavigationTree items={menu} />}
 *       phoneMenu={<NavigationTiles items={menu} />}
 *     />
 *
 * What waits inside a folded module is on its square, or nobody would open it to find out. Every
 * square of a screen is a link, `#<id>`, as the tree's rows: it opens in another tab, and
 * following it closes the phone's menu.
 */
export function NavigationTiles({ items, current, onNavigate, label }: NavigationTilesProps) {
  const copy = useUiCopy();
  const surface = useSurface();
  const [path, setPath] = useState<readonly string[]>([]);
  const heading = useRef<HTMLButtonElement>(null);

  let shown = items;
  let folder: NavItem | undefined;
  for (const id of path) {
    const next = shown.find((item) => item.id === id);
    if (next?.children === undefined) break;
    folder = next;
    shown = next.children;
  }

  /* The square that was pressed is gone with its page: the focus goes to the way back, where
     reading the folder starts. Going back to the first page there is no heading to take it. */
  const depth = path.length;
  useEffect(() => {
    if (depth > 0) heading.current?.focus();
  }, [depth]);

  const go = (id: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onNavigate?.(id);
  };

  return (
    <nav
      data-ui="navigation-tiles"
      aria-label={label ?? copy.shell.menus}
      className="@container/tiles flex min-w-0 flex-col gap-2 p-3"
    >
      {folder === undefined ? null : (
        <button
          ref={heading}
          type="button"
          data-ui="navigation-tiles.back"
          aria-label={`${copy.navigation.back}: ${folder.label}`}
          onClick={() => setPath(path.slice(0, -1))}
          className={`flex min-h-(--size-control-lg) cursor-pointer items-center gap-1 self-start rounded-control pr-3 text-lead font-semibold focus-visible:outline-2 ${bySurface(
            surface,
            "text-ink focus-visible:outline-primary",
            "text-chrome-ink focus-visible:outline-chrome-link",
          )}`}
        >
          <ChevronLeft aria-hidden strokeWidth={2} className="size-6 shrink-0" />
          {folder.label}
        </button>
      )}
      <ul className={TILE_GRID}>
        {shown.map((item) => {
          const module = (item.children ?? []).length > 0;
          const here = holds(item, current);
          const face = (
            <TileFace
              label={item.label}
              icon={item.tileIcon ?? item.icon ?? folder?.icon}
              count={waiting(item)}
              here={here}
              surface={surface}
            />
          );
          return (
            <li key={item.id} data-ui="navigation.item" data-key={item.id}>
              {module ? (
                <button
                  type="button"
                  aria-haspopup="true"
                  onClick={() => setPath([...path, item.id])}
                  className={tileBox(surface, here)}
                >
                  {face}
                </button>
              ) : (
                <a
                  href={`#${item.id}`}
                  aria-current={here ? "page" : undefined}
                  onClick={go(item.id)}
                  className={tileBox(surface, here)}
                >
                  {face}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
