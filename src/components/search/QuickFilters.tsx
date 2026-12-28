"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { bySurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { MenuOption } from "@sincpro/web-ui/primitives/menu/Menu";

/** The filters marked `quick`, one press away under the bar. */
export function QuickFilters({
  options,
  surface,
  onSelect,
}: {
  options: readonly MenuOption[];
  surface: Surface;
  onSelect: ((id: string) => void) | undefined;
}) {
  const copy = useUiCopy();
  return (
    <div
      role="group"
      aria-label={copy.search.quickFilters}
      data-ui="search.quick"
      className="flex min-w-0 flex-wrap items-center gap-1.5"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const isOn = option.checked === true;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={isOn}
            disabled={option.disabled}
            title={option.hint}
            onClick={() => (option.onSelect ?? (() => onSelect?.(option.id)))()}
            className={`inline-flex h-(--size-control-sm) shrink-0 items-center gap-1 rounded-pill border px-2.5 text-micro font-medium transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:opacity-45 ${
              isOn
                ? bySurface(
                    surface,
                    "border-primary/40 bg-primary/10 text-primary",
                    "border-chrome-link/40 bg-chrome-link/15 text-chrome-link",
                  )
                : bySurface(
                    surface,
                    "border-line-strong text-ink hover:bg-ink/5",
                    "border-chrome-ink/30 text-chrome-ink hover:bg-chrome-ink/10",
                  )
            }`}
          >
            {Icon === undefined ? null : (
              <Icon className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
