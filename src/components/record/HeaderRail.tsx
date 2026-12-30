"use client";

import { BackLink } from "@sincpro/web-ui/components/record/BackLink";
import { Breadcrumb, type Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import {
  DirtyActions,
  type DirtyState,
  SavedMark,
} from "@sincpro/web-ui/components/record/DirtyActions";
import { isPrimary, type thumbPlan } from "@sincpro/web-ui/components/record/ThumbBar";
import { ByScreen } from "@sincpro/web-ui/foundations/ByScreen";
import { SurfaceProvider } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { Line } from "@sincpro/web-ui/primitives/block/Line";
import type { ReactNode } from "react";

/** The counters wrap where there is room. On a phone they are ONE line that scrolls, edge to edge:
 *  wrapped, they took three rows before the record's name. */
const COUNTERS =
  "flex min-w-0 flex-wrap items-center gap-2 max-sm:scroll-quiet max-sm:-mx-3 max-sm:flex-nowrap max-sm:px-3";

type RailProps = {
  crumbs?: readonly Crumb[];
  pager?: ReactNode;
  surface: Surface;
  /** What hangs off the record, with its notices' indicator; `null` when there is none. */
  counters: ReactNode;
  status?: ReactNode;
  /** How the record stands, in figures: the last row, the whole width of the rail. */
  metrics?: ReactNode;
  /** Absent when the actions float (`Record.Dock`). */
  actions?: ReactNode;
  /** Save / Discard, when the rail is what says them. */
  dirty?: DirtyState;
  saved: boolean;
};

/** Where I am: the trail. On a phone, the way back alone — short, it shares its line with the
 *  pager — when there is somewhere to go back to. */
function Trail({
  crumbs = [],
  surface,
  size,
}: Pick<RailProps, "crumbs" | "surface"> & { size?: "lg" }) {
  if (crumbs.length === 0) return null;
  const trail = <Breadcrumb crumbs={crumbs} surface={surface} size={size} />;
  if (crumbs.length === 1) return trail;
  return <ByScreen phone={<BackLink crumbs={crumbs} surface={surface} />} desktop={trail} />;
}

/** THE MODERN RAIL — two lines, by weight. Row 1: WHERE I AM — the trail at
 *  the title's size — and which of eighty. Row 2, a step down, what the record
 *  HAS and where it is at: the counters (boxes) at the start, the state at the
 *  end. Under the trail on its own line the counters read as one more crumb;
 *  beside the state they read as the record's. The actions float
 *  (`Record.Dock`). */
function ModernRail({
  crumbs,
  pager,
  surface,
  counters,
  status,
  actions,
  dirty,
  saved,
}: RailProps) {
  const isEmpty =
    counters === null && status === undefined && actions === undefined && dirty === undefined;
  return (
    <>
      <Line
        centerBelow
        start={<Trail crumbs={crumbs} surface={surface} size="lg" />}
        end={pager}
      />
      {isEmpty ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          {dirty !== undefined ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <DirtyActions {...dirty} />
            </div>
          ) : actions === undefined ? null : (
            <div className="flex shrink-0 items-center gap-1.5">
              {actions}
              <SavedMark saved={saved} />
            </div>
          )}
          {counters === null ? null : <div className={COUNTERS}>{counters}</div>}
          {status === undefined ? null : (
            <div className="ml-auto flex shrink-0 flex-col items-end gap-1.5 max-sm:w-full max-sm:items-stretch">
              {status}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** What can be done, at the start of the second row. The actions are NEVER clipped: they are the
 *  only thing in this row that produces something, and a button cut in half is a
 *  button that does not get pressed. What gives way is the state. */
function RailActions({
  actions,
  thumb,
  dirty,
  isSaidHere,
  saved,
}: Pick<RailProps, "actions" | "dirty" | "saved"> & {
  thumb: ReturnType<typeof thumbPlan>;
  isSaidHere: boolean;
}) {
  if (dirty !== undefined)
    return (
      <div className="flex shrink-0 items-center gap-1.5 @max-handheld/record:hidden">
        <DirtyActions {...dirty} />
      </div>
    );
  const said = isSaidHere ? <SavedMark saved={saved} /> : null;
  if (actions === undefined) return said;
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {thumb.primaries.length === 0
        ? actions
        : thumb.rail.map((node) =>
            isPrimary(node) ? (
              <span
                key={node.key}
                data-thumb-moves=""
                className="contents @max-handheld/record:hidden"
              >
                {node}
              </span>
            ) : (
              node
            ),
          )}
      {/* After the actions, not before: the primary stays where the hand
          left it, and «Guardado» is read as the answer to it. */}
      {said}
    </div>
  );
}

function TraditionalRail({
  crumbs,
  pager,
  surface,
  counters,
  status,
  actions,
  dirty,
  saved,
  thumb,
  isSaidHere,
}: RailProps & { thumb: ReturnType<typeof thumbPlan>; isSaidHere: boolean }) {
  const isEmpty =
    actions === undefined &&
    status === undefined &&
    dirty === undefined &&
    !(saved && isSaidHere);
  return (
    <>
      {/* Row 1 — WHERE I AM: where I come from, what hangs off this, and
          which of eighty I am on. The counters go in the center because they
          are the bridge between the two: they hang off the record but they
          take you somewhere else.

          And the centre is centred against the LINE, not against what is left: the
          two sides ask for `--container-trail` and grow evenly, so a
          fifty-character name on the left no longer pushes the
          counters against the edge. What does not fit in its half is clipped
          inside its half; what does not fit in the line drops to the next
          row. See `primitives/block/Line.tsx`. */}
      <Line
        /* On a phone: the way back and the pager on one line, the counters on
           the next, which scrolls. */
        centerBelow
        start={<Trail crumbs={crumbs} surface={surface} />}
        center={
          /* The notices' indicator rides with the counters: both are about the
             record and both open something; neither is my position in front of
             it. */
          counters === null ? undefined : (
            <div className={`${COUNTERS} justify-center max-sm:flex-1 max-sm:justify-start`}>
              {counters}
            </div>
          )
        }
        end={pager}
      />
      {isEmpty ? null : (
        /* Row 2 — WHAT I CAN DO and WHERE IT IS AT: actions stuck to the
           left edge, the history and the state stuck to the right one. No
           `flex-wrap`: wrapping split the row in two and the state ended up
           below the actions, which is another hierarchy. */
        <div className="flex min-w-0 items-start gap-x-4 max-sm:flex-wrap max-sm:gap-y-2">
          <RailActions
            actions={actions}
            thumb={thumb}
            dirty={dirty}
            isSaidHere={isSaidHere}
            saved={saved}
          />
          {status === undefined ? null : (
            <div className="ml-auto flex min-w-0 flex-col items-end gap-1.5 max-sm:basis-full max-sm:items-stretch">
              {status}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** THE RAIL: the control bar above the record, drawn in the style of the view. */
export function HeaderRail({
  look,
  column,
  thumb,
  isSaidHere,
  metrics,
  ...rail
}: RailProps & {
  look: ViewStyle;
  /** The width of the page's column, so the buttons line up with the paper they act on. */
  column: string;
  thumb: ReturnType<typeof thumbPlan>;
  /** «Guardado» is said in the rail, where Save was — not when Save floats. */
  isSaidHere: boolean;
}) {
  const isModern = look === "modern";
  const band = rail.surface === "chrome" ? "bg-chrome" : "border-b border-line bg-surface";
  return (
    <SurfaceProvider value={rail.surface}>
      {/* The record's width, measured for the rail: below `handheld` its primary
          and its dirty actions move to the thumb bar. Named, so nothing inside the
          rail that asks an unnamed `@container` finds this one. */}
      <div className="@container/record">
        <div
          className={
            isModern
              ? /* Modern: the rail is the page's heading on the ground, not a white strip. */
                "bg-ground px-3 pt-4 pb-1"
              : `px-3 py-2.5 ${band}`
          }
        >
          <div className={`flex flex-col gap-2 ${column}`}>
            {isModern ? (
              <ModernRail {...rail} />
            ) : (
              <TraditionalRail {...rail} thumb={thumb} isSaidHere={isSaidHere} />
            )}
            {metrics}
          </div>
        </div>
      </div>
    </SurfaceProvider>
  );
}
