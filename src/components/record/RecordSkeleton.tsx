"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";

/* ==================================================================== *
 *  THE RECORD'S SHEET, WHILE IT ARRIVES.
 *
 *  Invoice and customer answered the wait with `Empty`: «Cargando…» in the
 *  middle of the page. That is the phrase for «there is nothing», and the record
 *  does exist — it has not arrived yet. The silhouette is the sheet's: the rail, the name,
 *  the four facts, the tabs and the body. When the record appears,
 *  it lands in the same place.
 *
 *  No shimmer. A pulse already means «this state is alive».
 * ==================================================================== */

const FACT_WIDTHS = ["w-16", "w-12", "w-20", "w-24"] as const;
const TAB_WIDTHS = ["w-14", "w-16", "w-20"] as const;

/** The shape of a record while it arrives, so nothing jumps when it does. */
export function RecordSkeleton({ label }: { label: string }) {
  const density = useDensity();
  const page = density === "comfortable";

  return (
    <article aria-busy="true" className="flex min-w-0 animate-reveal-late flex-col">
      <span className="sr-only">{label}</span>
      {page ? (
        <div aria-hidden className="flex items-center gap-3 bg-chrome px-3.5 py-2.5">
          <span className="h-3 w-24 rounded-control bg-chrome-ink/15" />
          <span className="h-3 w-40 rounded-control bg-chrome-ink/10" />
          <span className="ml-auto h-(--size-control-sm) w-28 rounded-control bg-chrome-ink/15" />
        </div>
      ) : null}
      <div aria-hidden className={page ? "border border-line bg-surface" : "bg-surface"}>
        <div
          className={`flex flex-col ${byDensity(density, "gap-3 px-4 pt-3.5 pb-4", "gap-2 py-2")}`}
        >
          <span className="h-5 w-72 max-w-full rounded-control bg-ink/8" />
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {FACT_WIDTHS.map((width) => (
              <span key={width} className="flex flex-col gap-1">
                <span className="h-2.5 w-10 rounded-control bg-ink/5" />
                <span className={`h-3.5 rounded-control bg-ink/8 ${width}`} />
              </span>
            ))}
          </div>
          <div className="flex gap-4 border-b border-line pb-2">
            {TAB_WIDTHS.map((width, index) => (
              <span
                key={width}
                className={`h-3 rounded-control ${index === 0 ? "bg-ink/10" : "bg-ink/5"} ${width}`}
              />
            ))}
          </div>
          <span className="h-24 rounded-box bg-ink/5" />
        </div>
      </div>
    </article>
  );
}
