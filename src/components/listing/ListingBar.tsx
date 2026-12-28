"use client";

import {
  BarAbout,
  BarActions,
  BarCenter,
  BarCount,
  BarHeading,
  BarSelection,
  BarViews,
  type ListCounter,
  type ListingBarSelection,
  useLineGap,
} from "@sincpro/web-ui/components/listing/ListingBarParts";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { SurfaceProvider, useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { Line } from "@sincpro/web-ui/primitives/block/Line";
import { Hint } from "@sincpro/web-ui/primitives/hint/Hint";
import type { ReactNode } from "react";

/** What a list says it is: its name, its sentence and what it is made of. */
export type ListIdentity = {
  title?: string;
  /** One sentence: what this list is made of, or what can be done with it. It
   *  goes below the title and that is why it can be a real sentence. */
  description?: string;
  /** The totals per category. The ones in the pagination say how many there
   *  are; these say what they are made of, which is another question. */
  counters?: readonly ListCounter[];
};

export type ListingBarProps = ListIdentity & {
  /** How the bar is drawn: `modern` makes the trail the heading and puts the search on the
   *  row of the controls (see the header). The list passes its view style. */
  look?: ViewStyle;
  /** What starts something new. It stays visible even when there is a selection. */
  actions?: ReactNode;
  /** When there are selected rows. It replaces the search, in the same place. */
  selection?: ListingBarSelection;
  search?: ReactNode;
  pagination?: ReactNode;
  /** Columns menu and presentation switcher. They sit on the actions row, on
   *  the right: they are how I look at the set, not how many of it I see. */
  views?: ReactNode;
  /** Where I come from. */
  crumbs?: ReactNode;
  /** `chrome` paints the whole band navy and everything inside inherits it:
   *  the search box, the pagination and the switcher. See `foundations/surface.tsx`. */
  surface?: Surface;
  /** One line, for a collection inside a record: search, count, views, actions. The
   *  description, the counters and the crumbs are not drawn — the record around it
   *  already says them. Always on the canvas. See the header. */
  inline?: boolean;
  /** How many records there are, said on the inline line when there is no
   *  `pagination` to say it. Ignored by the two-row bar: its identity has counters. */
  count?: number;
};

/** THE BAR — two rows, two questions.
 *
 *      ┌──────────┬──────────────────────────────┬──────────────┐
 *      │ crumbs   │ 🔍 search…  ⚙3               │ 1–8 of 187 ‹ › │
 *      ├──────────┼──────────────────────────────┼──────────────┤
 *      │ [New]    │ Facturas · 180 · 7 · 8       │ [columns] [▤][▦] │
 *      └──────────┴──────────────────────────────┴──────────────┘
 *        WHERE / HOW MUCH I SEE                    HOW I LOOK
 *
 *  Pagination answers how much of the filtered set is on screen, so it stays
 *  with the search. Columns and the presentation switcher answer how the set
 *  is looked at, so they sit with the actions — not next to the page range.
 *  Putting the four of them on the search line is how the field and «1–80»
 *  painted over each other the moment the window shrank.
 *
 *  ── Why it is two lines tall ────────────────────────────────────────
 *
 *  Because the three things that go on the left do not fit in one: a
 *  comfortable button is 34 px tall, a list title may have to wrap onto two
 *  lines, and below it goes a sentence saying what the list is made of. Forcing
 *  it into a single line means shrinking the button —the defect we already
 *  fixed— or truncating the title, which is worse: a list that cannot be named
 *  in full is indistinguishable from the one next to it.
 *
 *  ── The selection transforms the bar, it does not add one ───────────
 *
 *  When rows get selected, the identity zone turns into «3 elegidas ✕» plus the
 *  actions that apply. **In the same place and without pushing anything.** A
 *  bar that appears shifts the list downwards right when somebody is ticking
 *  checkboxes, and the row they were about to tick is no longer where it was.
 *
 *  The actions on the left do NOT go away: «Nuevo» stays available with three
 *  rows selected, because selecting is not entering a mode.
 *
 *  ── The modern style: the trail is the heading ──────────────────────
 *
 *      ┌──────────────────────────────────────────────────────────────────┐
 *      │ Ventas › Andina › Pedidos                            ( 1–12 / 12 ‹ › ) │
 *      │ what it is made of  🔍 search…                  [sort][cols] [▤▦] │
 *      └──────────────────────────────────────────────────────────────────┘
 *              ( Pedidos │ Importar · Exportar ▾ · + Nueva cotización )   ← floats
 *
 *  As a record in the modern style, WHERE I AM is the page's heading: the trail at the
 *  title's size (`Breadcrumb size="lg"`), its last crumb the list's name — so the title is
 *  not said twice —, and the page range at the other end, as the record's pager pill. Its
 *  counters are not here: beside the trail they read as more crumbs; the list draws them as
 *  mini stats under the bar (`List.Metrics`). The second row is how I look at the set: what
 *  it is made of (the description), the search centred, sort, columns and the faces. The
 *  list's actions float at the bottom of the screen in a pill named by the list
 *  (`List.Dock`), which turns into what is done to the chosen rows while some are chosen;
 *  given `placement="bar"`, or drawn by hand, they take the start of the second row and the
 *  description goes on demand (`Hint`) beside the heading. Without crumbs the title is the
 *  heading. Compact keeps the one bar below.
 *
 *  ── Inside a record it is ONE line (`inline`) ────────────────────────
 *
 *      ┌───────────────────────────────────────────────────────────────┐
 *      │ 🔍 search the lines…               12 records  [sort][cols][▤▦] │
 *      └───────────────────────────────────────────────────────────────┘
 *        WHAT I LOOK FOR (fills)          HOW MANY    HOW I LOOK
 *
 *  A collection that is a FIELD of a record — the lines of an order, the
 *  contacts of a customer, the journal items of an invoice — is not a screen.
 *  Everything the two rows above answer is already answered by the record
 *  around it: where I am (the record's crumbs), what this is (the tab it sits
 *  in), what I can do (the record's actions). Drawn with the page bar, it
 *  spent two rows and a rule on the one question left —the search, alone and
 *  centred on the first row; «Ordenar» and the switcher alone on the second—
 *  and pushed the rows, which are what the tab is for, below the fold.
 *
 *  So it is a single line, and the order is the order of the questions: the
 *  search FILLS from the left (it is the only thing with variable content),
 *  then how many there are, then how they are looked at, then what starts a
 *  new one. No band, no padding, no hairline: it sits on the record's paper,
 *  aligned with the fields above it, and a light band inside a white sheet is
 *  a rectangle inside a rectangle.
 *
 *  On a phone the line breaks by itself, with no threshold written anywhere:
 *  the search asks for `--container-name` before it gives up its place, so
 *  when the controls do not fit next to it they drop to a second line, pushed
 *  to the right, and the search keeps the whole first one.
 *
 *  The count is a live region: typing in the search changes it, and somebody
 *  who cannot see the rows thin out hears how many are left. With
 *  `pagination` the page range replaces it — it already says how many. */
export function ListingBar(props: ListingBarProps) {
  const { selection, search, surface, inline = false, look = "traditional" } = props;
  const isRoomy = useDensity() === "comfortable";
  const activeSurface = useSurface(inline ? "canvas" : surface);
  /* Selecting replaces the search box: what gets selected is over what is ALREADY filtered, so
     searching there would change the set underneath the selection. */
  const center =
    selection !== undefined && selection.count > 0 ? (
      <BarSelection {...selection} />
    ) : search === undefined ? null : (
      <div className="w-full min-w-0">{search}</div>
    );

  if (inline)
    return (
      <SurfaceProvider value="canvas">
        <InlineBar {...props} center={center} />
      </SurfaceProvider>
    );

  /* The modern bar only with room for an identity: compact (a drawer, a phone) keeps the
     traditional one. */
  const Shape = look === "modern" && isRoomy ? ModernBar : TraditionalBar;
  return (
    <SurfaceProvider value={activeSurface}>
      <Band onChrome={activeSurface === "chrome"}>
        <Shape {...props} center={center} />
      </Band>
    </SurfaceProvider>
  );
}

/** A shape of the bar: what the bar was given, and what goes in its centre — the search, or
 *  the selection in its place. */
type ShapeProps = ListingBarProps & { center: ReactNode };

/**
 * The band the bar stands on, and it IS the bar's surface: the background reaches the edges and
 * everything inside inherits it, so there is no way to forget to pass it — which is how the
 * status bar ended up with the canvas palette on top of the navy.
 *
 * On the canvas it is a light control band: white, a hairline below, the same padding as the
 * dark one — a list inside an application whose bar is already dark keeps ONE dark band per
 * screen. Without its own band the bar sat flush on the page and its controls had nothing to
 * belong to.
 */
function Band({ onChrome, children }: { onChrome: boolean; children: ReactNode }) {
  const padding = byDensity(useDensity(), "px-5 py-3", "px-2.5 py-2");
  return (
    <div
      className={`flex min-w-0 flex-col ${onChrome ? "bg-chrome" : "border-b border-line bg-surface"} ${padding}`}
    >
      {children}
    </div>
  );
}

/** ONE line, for a collection that is a field of a record. */
function InlineBar({ title, center, pagination, count, views, actions }: ShapeProps) {
  const density = useDensity();
  return (
    <div
      className={`flex min-w-0 flex-wrap items-center gap-y-1.5 ${byDensity(density, "gap-x-3", "gap-x-2")}`}
    >
      {/* Its name, when it has one to say: inside a tab the tab names it and nothing is
          written; standing alone among the record's sections it needs one, at the level of
          a group title — a heading of the record, not of a screen. */}
      {title === undefined ? null : (
        <h2 className="min-w-0 shrink-0 truncate text-body font-semibold text-ink">
          {title}
        </h2>
      )}
      {/* `basis` is what the search asks for before the line breaks; `flex-1` is what makes
          it fill once it has its line. `overflow-x-clip` for `BarCenter`'s reason: the filter
          panel hangs out of this box. */}
      {center === null ? null : (
        <div className="flex min-w-0 flex-1 basis-(--container-name) items-center overflow-x-clip overflow-y-visible">
          {center}
        </div>
      )}
      {pagination ?? (count === undefined ? null : <BarCount count={count} />)}
      <BarViews>{views}</BarViews>
      <BarActions className={views === undefined ? "ml-auto" : ""}>{actions}</BarActions>
    </div>
  );
}

/**
 * TWO rows, and the split is the same one as in a record:
 *   1 · WHERE I AM and HOW MANY THERE ARE — crumbs, search, page range.
 *   2 · WHAT I CAN DO and HOW I LOOK — actions, identity, columns / views.
 *
 * Views used to sit next to the pagination. On a narrow window the search field and
 * «1–80 / 211» painted over each other; columns and the switcher were the extra weight on a
 * line that only needed how MANY.
 */
function TraditionalBar({
  title,
  description,
  counters,
  crumbs,
  center,
  pagination,
  actions,
  views,
}: ShapeProps) {
  const density = useDensity();
  const onChrome = useSurface() === "chrome";
  const lineGap = useLineGap();
  /* In compact the title and the description are NOT drawn, and it is not for lack of room: in
     a preview or on a phone, the surface header already says what I am looking at. Repeating it
     here burns the only line there is for the search box — which is what is actually needed. */
  const hasIdentity = density === "comfortable";
  const hasControls = actions !== undefined || hasIdentity || views !== undefined;
  /* A list that is only its name has no first row: empty, its hairline was a stray line. */
  const hasPlace = crumbs !== undefined || center !== null || pagination !== undefined;

  /* The search field goes in the CENTRE of the line, centred against the line: it asks for
     `--container-search` and the two sides share what is left in equal halves. Before, it took
     the rest, so a long trail on the left pushed it —and two lists in a row drew their search
     box in two different places—. See `primitives/block/Line.tsx`. */
  const where = (
    <Line
      asks="var(--container-crumb)"
      centerAsks={center === null ? "auto" : "var(--container-search)"}
      gap={lineGap}
      align="items-start"
      start={crumbs}
      center={center === null ? null : <BarCenter>{center}</BarCenter>}
      end={pagination}
    />
  );

  return (
    <div className={`flex min-w-0 flex-col ${byDensity(density, "gap-2", "gap-1.5")}`}>
      {/* On the light bar the two rows are two questions — where I am / what I can do — and a
          hairline between them says so; without it the crumbs, the search and the actions
          read as one crowded line under the sidebar. */}
      {!hasPlace ? null : !onChrome && hasControls ? (
        <div className="border-b border-line pb-2">{where}</div>
      ) : (
        where
      )}
      {!hasControls ? null : (
        /* On a narrow list (a phone, a drawer) the name and its counters take the whole first
           line and the action and the controls go below: squeezed between them, the
           description wrapped one word per line. */
        <div
          className={`flex min-w-0 flex-wrap items-center gap-y-2 ${byDensity(density, "gap-x-4", "gap-x-2")}`}
        >
          <BarActions>{actions}</BarActions>
          {!hasIdentity ? null : (
            <div className="flex min-w-0 flex-1 flex-col @max-2xl:order-first @max-2xl:basis-full">
              {title === undefined ? null : <BarHeading title={title} />}
              <BarAbout description={description} counters={counters} />
            </div>
          )}
          <BarViews>{views}</BarViews>
        </div>
      )}
    </div>
  );
}

/** The trail as the heading, and the search on the row of the controls — see «The modern
 *  style» above. */
function ModernBar({
  title,
  description,
  crumbs,
  center,
  pagination,
  actions,
  views,
}: ShapeProps) {
  const density = useDensity();
  const onChrome = useSurface() === "chrome";
  const lineGap = useLineGap();
  return (
    <div className={`flex min-w-0 flex-col ${byDensity(density, "gap-2", "gap-1.5")}`}>
      <Line
        start={
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {crumbs === undefined ? (
              title === undefined ? null : (
                <BarHeading title={title} />
              )
            ) : (
              <>
                {/* The trail says the name; the outline still has the list's heading. */}
                {title === undefined ? null : <h2 className="sr-only">{title}</h2>}
                {crumbs}
              </>
            )}
            {/* What the list is made of goes on demand only when its actions hold the start
                of the controls' row; else it IS that start (below). */}
            {description === undefined || actions === undefined ? null : (
              <Hint>{description}</Hint>
            )}
          </div>
        }
        end={pagination}
      />
      <Line
        /* The controls keep their width and the description gives its own up (it wraps, then is
           cut): equal halves smaller than the controls drew «Order» under the search. */
        wholeEnd
        asks="var(--container-label)"
        centerAsks={center === null ? "auto" : "var(--container-search)"}
        gap={lineGap}
        start={
          actions !== undefined ? (
            <BarActions>{actions}</BarActions>
          ) : description === undefined ? null : (
            /* What the list is made of, beside the search — the side the actions leave when
               they float. Not the title: the trail's last crumb already says it. */
            <p
              className={`line-clamp-2 min-w-0 text-micro ${onChrome ? "text-chrome-muted" : "text-muted"}`}
            >
              {description}
            </p>
          )
        }
        center={center === null ? null : <BarCenter>{center}</BarCenter>}
        end={<BarViews>{views}</BarViews>}
      />
    </div>
  );
}
