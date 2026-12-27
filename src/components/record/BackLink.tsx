"use client";

import type { Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-aria-components";

/**
 * The way back on a phone: «‹ Pagos», one press to the place this was opened from, as every
 * application on that phone says it. It takes the trail's `crumbs` and goes to the one before the
 * last:
 *
 *     <ByScreen phone={<BackLink crumbs={crumbs} />} desktop={<Breadcrumb crumbs={crumbs} />} />
 *
 * Context: a trail wrapped in three lines there, and its last crumb repeated the name the sheet
 * opens with. Only where that name is written right under it — elsewhere the trail is the one
 * thing saying where one is. With nowhere to go back to it draws nothing.
 */
export function BackLink({
  crumbs,
  surface: surfaceProp,
}: {
  crumbs: readonly Crumb[];
  surface?: Surface;
}) {
  const copy = useUiCopy();
  const chrome = useSurface(surfaceProp) === "chrome";
  const here = crumbs[crumbs.length - 1];
  const parent = crumbs[crumbs.length - 2];
  if (here === undefined || parent === undefined) return null;
  return (
    <nav
      aria-label={`${copy.record.location}: ${here.label}`}
      data-ui="back-link"
      className="flex min-w-0"
    >
      <Link
        isDisabled={parent.onClick === undefined}
        onPress={parent.onClick}
        className={({ isFocusVisible }) =>
          `-ml-1.5 flex min-h-(--size-control-md) min-w-0 cursor-pointer items-center gap-0.5 rounded-control pr-2 text-body font-medium outline-0 ${
            chrome ? "text-chrome-link" : "text-primary"
          } ${isFocusVisible ? "outline-2 outline-primary" : ""}`
        }
      >
        <ChevronLeft aria-hidden strokeWidth={2} className="size-5 shrink-0" />
        <span className="truncate">{parent.label}</span>
      </Link>
    </nav>
  );
}
