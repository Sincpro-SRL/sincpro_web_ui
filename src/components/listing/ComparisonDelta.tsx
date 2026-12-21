import type { ReactNode } from "react";

/** The caller formats both values and decides if an increase is good. A zero
 * reference can still have an absolute difference without a percentage. */
export function ComparisonDelta({
  change,
  percent,
  tone = "neutral",
}: {
  change: ReactNode;
  percent?: ReactNode;
  tone?: "neutral" | "good" | "bad";
}) {
  return (
    <span
      data-ui="comparison-delta"
      className={`inline-flex items-baseline gap-1 text-micro tabular-nums ${tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : "text-muted"}`}
    >
      {change}
      {percent != null && <span>({percent})</span>}
    </span>
  );
}
