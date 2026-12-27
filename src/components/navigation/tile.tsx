import { bySurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import { LayoutGrid, type LucideIcon } from "lucide-react";

/** The grid the squares sit in: three across a phone, more where there is room. */
export const TILE_GRID =
  "grid grid-cols-3 gap-2 @md/tiles:grid-cols-4 @2xl/tiles:grid-cols-6";

/** The box of a square: one press, as tall as its neighbours whatever its name takes. */
export function tileBox(surface: Surface, here: boolean): string {
  return `relative flex size-full min-w-0 cursor-pointer flex-col items-center gap-2 rounded-ui-tile px-1.5 py-3 text-center no-underline transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:-outline-offset-2 ${bySurface(
    surface,
    `focus-visible:outline-primary ${here ? "bg-primary/8 text-primary" : "text-ink hover:bg-ink/4 active:bg-ink/8"}`,
    `focus-visible:outline-chrome-link ${here ? "bg-chrome-link/15 text-chrome-link" : "text-chrome-ink hover:bg-chrome-ink/8 active:bg-chrome-ink/14"}`,
  )}`;
}

/** What a square shows: its icon in a box, what waits there on its corner, its name whole. */
export function TileFace({
  label,
  icon,
  count,
  here,
  surface,
}: {
  label: string;
  icon: LucideIcon | undefined;
  count: number | undefined;
  here: boolean;
  surface: Surface;
}) {
  const Icon = icon ?? LayoutGrid;
  return (
    <>
      <span
        aria-hidden
        className={`grid size-12 shrink-0 place-items-center rounded-ui-tile ${bySurface(
          surface,
          here ? "bg-primary text-surface" : "bg-primary/8 text-primary",
          here ? "bg-chrome-link text-chrome" : "bg-chrome-ink/10 text-chrome-ink",
        )}`}
      >
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
      {/* Two lines and no cut word: «Mensualidades por aprobar» is a name, not «Mensualid…». */}
      <span className="line-clamp-2 w-full text-micro font-medium wrap-anywhere">
        {label}
      </span>
      {count === undefined || count <= 0 ? null : (
        <span className="absolute top-1.5 left-1/2 flex translate-x-3 rounded-pill">
          <Count value={count} max={99} solid tone="info" />
        </span>
      )}
    </>
  );
}
