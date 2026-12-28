"use client";

import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE PAGE — [sheet | Actividad], on the ground.
 *
 *  Two columns, joined, placed together and centred: the sheet
 *  (≤ --container-sheet, 72rem) and, at its RIGHT, the record's ACTIVITY
 *  (--container-activity, 22rem, growing on a wide page up to 48rem: the sheet is
 *  compact by design, the conversation is what gains) — no strip of ground between them, so the page
 *  reads left to right as one paper: the record, then what it has. The pair is at
 *  most --container-record (120rem) wide; on a 1680 px desk the column is ~31rem.
 *
 *  A note of a field or a row is not drawn in the column: its mark (`Flag`) stays
 *  by its label or at its row — WHERE — and the activity lists it with the record's
 *  notices above the timeline — WHAT —, taking you to it on press. Cards aligned in
 *  the column were tried and dropped: they and the history fought for one column,
 *  and the history is what everybody reads.
 *
 *  As the page narrows: below --container-beside (76rem) the activity goes BELOW
 *  the sheet as a card at the sheet's width.
 *
 *  Folded, the column is a slim strip with its counts; the pair re-centres and the
 *  sheet keeps its width. A container query, not the window: with four panels open
 *  each is 380 px on a 1,600 screen.
 *
 *  The sheet clips with `overflow-clip`, not `overflow-hidden`: hidden would make it
 *  a scroll container and the line table header would stick inside it, not under
 *  the application bar.
 * ==================================================================== */

type AroundTheRecord = {
  /** The band across the corner: what the record IS now. */
  ribbon?: ReactNode;
  /** What is WRONG with the record: always seen, never read as a field. */
  blocking?: ReactNode;
  activity?: ReactNode;
  /** The record: its name and its body. */
  children: ReactNode;
};

/** The record on PAPER, on the ground, with its activity at its right or below. */
export function RecordPage({
  ribbon,
  blocking,
  activity,
  isBeside,
  isFull,
  hasSheet,
  column,
  children,
}: AroundTheRecord & {
  /** The activity is a column at the RIGHT of the sheet when the page is wide. */
  isBeside: boolean;
  isFull: boolean;
  /** Not in the form styles whose sections are the cards. */
  hasSheet: boolean;
  column: string;
}) {
  return (
    <div className="bg-ground px-3 pt-3 pb-3">
      <div className="@container/page">
        <div
          className={`flex min-w-0 flex-col gap-3 ${column} ${
            isBeside
              ? `@beside/page:flex-row @beside/page:items-stretch @beside/page:justify-center ${
                  hasSheet ? "@beside/page:gap-0" : "@beside/page:gap-4"
                }`
              : ""
          }`}
        >
          <div
            className={`flex min-w-0 flex-1 flex-col gap-3 ${
              isBeside && !isFull
                ? "mx-auto w-full max-w-(--container-sheet) @beside/page:mx-0"
                : ""
            }`}
          >
            {/* What is wrong sits OUTSIDE the sheet, between the rail and the
                paper, at the paper's width: always seen, never read as a field. */}
            {blocking}
            <div
              className={`relative flex min-w-0 flex-col overflow-clip ${
                hasSheet ? "rounded-box border border-line bg-surface" : ""
              } ${isBeside && hasSheet ? "@beside/page:rounded-r-none" : ""}`}
            >
              {ribbon}
              {children}
            </div>
            {isBeside ? null : activity}
          </div>
          {isBeside ? (
            /* After the sheet: the record first, what is around it second — in the
               reading order and on screen. */
            <div className="mx-auto w-full max-w-(--container-sheet) min-w-0 @beside/page:mx-0 @beside/page:flex @beside/page:w-auto @beside/page:max-w-none @beside/page:shrink-0">
              {activity}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** No paper (a modal, a drawer): one surface, no ground beside
 *  it — the band first, the record, and the activity below. */
export function RecordSurface({ ribbon, blocking, activity, children }: AroundTheRecord) {
  const density = useDensity();
  return (
    <div className="relative flex min-w-0 flex-1 flex-col overflow-clip bg-surface">
      {ribbon}
      {blocking === undefined ? null : (
        <div className={byDensity(density, "px-4 pt-3.5", "pb-2")}>{blocking}</div>
      )}
      {children}
      {activity === undefined ? null : (
        <div className={byDensity(density, "px-4 pb-4", "pb-2")}>{activity}</div>
      )}
    </div>
  );
}
