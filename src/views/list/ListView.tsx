"use client";

import { Listing } from "@sincpro/web-ui/components/listing/Listing";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type Pivot, pivotFrom, pivotIsEmpty } from "@sincpro/web-ui/foundations/pivot";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty, Failed, Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { ProgressBar } from "@sincpro/web-ui/primitives/value/ProgressBar";
import { WIDE_PRESENTS } from "@sincpro/web-ui/views/list/columns";
import { ListBody } from "@sincpro/web-ui/views/list/ListBody";
import { useListBar, useListStatistics } from "@sincpro/web-ui/views/list/ListViewBar";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { useListColumns } from "@sincpro/web-ui/views/list/useListColumns";
import { useListDock } from "@sincpro/web-ui/views/list/useListDock";
import { useListSet } from "@sincpro/web-ui/views/list/useListSet";
import { useNarrowList } from "@sincpro/web-ui/views/list/useNarrowList";
import { useReachBottom } from "@sincpro/web-ui/views/list/useReachBottom";
import { useMemo } from "react";

/**
 * THE DRAWING of a list. **The door is `List`**, which is written as a tree and
 * translates the slots into this — here everything comes in as props because here
 * everything has already been decided: whoever composes does not choose between two ways of writing the same thing,
 * because this is not published.
 *
 * Context: `invoices.view.tsx` has 349 lines and about 120 of them are
 * re-assembling this: the bar, the search field, the grouping and the three
 * states. Ten views with their own copy are 1,200 lines that drift apart one at
 * a time, one per week — and it already happened: Facturas had a text
 * `<input>` while the modal explorer had facets, filters and grouping. The same
 * list, in two places, with two sets of capabilities.
 *
 * **Grouping, sorting and which columns are on screen belong to the SET;
 * rows, table and board are three PRESENTATIONS of the same set.** Until now
 * grouping only existed inside `DataTable`, so switching presentation lost
 * the grouping; the columns submenu existed only on FrameView, and every
 * column could hide. Odoo splits required vs optional — that split lives in
 * `useColumnControl`. Collapse lives in `useTreeControl`.
 *
 * The escape hatch is `children`: whatever the archetype did not foresee gets
 * drawn anyway, and its appearing there is the signal that the archetype is
 * missing something.
 *
 * What is decided once for every face is a hook — the set (`useListSet`), its columns
 * (`useListColumns`), where its actions go (`useListDock`) —; which face draws it is `ListBody`'s,
 * and this is the frame around it: the bar, the states, what floats.
 */
export function ListView<T extends object>(list: ListViewProps<T>) {
  const { embedded = false, present: requested = "rows", presents, faces, state } = list;
  const copy = useUiCopy();
  const hangs = list.tree !== undefined;
  const wide = useMemo(
    () => [
      /* Hanging from one another, the records stay a table at any width: as loose rows only the
         first level would be seen, and nothing would say there is more. */
      ...WIDE_PRESENTS.filter((id) => id !== "table" || !hangs),
      ...(faces ?? []).filter((face) => face.wide === true).map((face) => face.id),
    ],
    [faces, hangs],
  );
  const { frame, offered, present } = useNarrowList(presents, requested, wide);
  /* Embedded, the list sits on the record's paper: there is no dark band to inherit, and a
     navy switcher inside a white sheet would be a second chrome on the screen. */
  const surface = embedded ? undefined : list.surface;

  const columns = useListColumns(list);
  const set = useListSet(list, present);
  const dock = useListDock(list);
  const bar = useListBar({ list, columns, present, offered, surface, dock });
  const statistics = useListStatistics(list);
  /* Something floats on this list: it reaches the bottom of what scrolls it, so the pill has one
     place — the bottom of the screen — however few the rows (`useReachBottom`). */
  const reach = useReachBottom(frame, dock.reachesBottom);

  /**
   * The grid to draw: the one handed in folded, or the one built
   * with the rows in hand.
   *
   * It is the same decision `pilesOf` takes for the buckets, and for the same
   * reason: who folded is not this layer's business.
   */
  const { pivot } = list;
  const folded = useMemo<Pivot | undefined>(() => {
    if (present !== "pivot") return undefined;
    if (pivot?.folded !== undefined) return pivot.folded;
    return pivot?.spec === undefined ? undefined : pivotFrom(set.items, pivot.spec);
  }, [present, pivot, set.items]);

  const isLoading = state?.loading === true;
  const isRefreshing = state?.refreshing === true && !isLoading;
  const error = state?.error ?? null;
  const hasNothing = !isLoading && hasNothingToDraw(list, present, folded);
  const isEmpty = hasNothing && error === null;
  /* Refused with nothing in hand, the refusal is all there is to say: beside it an empty grid
     reads as «there is nothing». A table keeps its headers, which say what was asked for. */
  const isBare = hasNothing && (error === null || present !== "table");

  return (
    /* The list is its own container (`@container`: the presentations adapt to the width
       the LIST has, not the window) and fills the space it is given. Before, every page
       wrapped it in a `div` to get both. */
    <div
      ref={frame}
      aria-busy={isRefreshing || isLoading}
      style={reach === undefined ? undefined : { minHeight: reach }}
      className="@container flex min-w-0 flex-1 flex-col bg-surface"
    >
      <Listing
        bar={bar}
        /* The bar stays on top: with 187 rows, scrolling to see the last one
           left you without search, without pager and without the switcher.
           Embedded it does NOT: the record has its own sticky parts (its rail, its tabs),
           and a second band stuck under them — or carried up into the frame's header slot,
           which is what a sticky list bar does under a sidebar — would cover the record
           for a collection of a dozen rows. */
        sticky={!embedded}
        surface={surface}
        metrics={
          statistics === undefined ? undefined : <div className="px-3.5">{statistics}</div>
        }
      >
        {isLoading ? (
          <Skeleton label={copy.failed.loading} shape={SHAPES[present] ?? "rows"} />
        ) : null}

        {/* EMPTY. What is declared wins —«importá tus facturas» knows what can be done— and
            if nothing was declared something is said anyway: a blank panel, with no
            rows and no explanation, does not say whether there is nothing or the cut
            ate everything. */}
        {isEmpty ? (
          list.filtered === true ? (
            <Empty
              {...list.empty?.whenFiltered}
              sentence={list.empty?.whenFiltered?.sentence ?? copy.list.emptyFiltered}
            />
          ) : (
            <Empty
              action={list.empty?.action}
              title={list.empty?.title}
              icon={list.empty?.icon}
              illustration={list.empty?.illustration}
              sentence={list.empty?.sentence ?? copy.list.empty}
            />
          )
        ) : null}

        {/* ALWAYS wrapped, refreshing or not: a wrapper that came and went with the state
            would remount the body on every question — the rows, an open editor, the focus. */}
        <div className="relative min-w-0">
          {isRefreshing ? (
            /* Over the top edge of the rows, not above them: the rows do not move. */
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
              <ProgressBar label={copy.list.refreshing} width="w-full" />
            </div>
          ) : null}
          {isLoading || isBare ? null : (
            <ListBody
              list={list}
              set={set}
              columns={columns}
              present={present}
              folded={folded}
            />
          )}
        </div>
      </Listing>

      {error === null ? null : (
        <div className="px-3 pt-(--spacing-block)">
          <Failed
            heading={copy.failed.list}
            sentence={error}
            action={
              state?.onRetry === undefined ? undefined : (
                <Button role="secondary" size="sm" onClick={state.onRetry}>
                  {copy.failed.retry}
                </Button>
              )
            }
          />
        </div>
      )}

      {dock.floating}
      {list.children}
    </div>
  );
}

/* It waits in the shape of what is coming: cards for a grid, lanes for a board, columns
   for a table — rows for the rest. */
const SHAPES: Partial<Record<ListPresent, "tiles" | "board" | "table">> = {
  tiles: "tiles",
  board: "board",
  table: "table",
  sheet: "table",
};

/**
 * Empty is having NOTHING to draw, and in the pivot that is not asked
 * by counting `items`: when the grid was folded by whoever keeps the data, the
 * screen's rows are buckets and the set may never have been
 * downloaded. Counting the records there is covering a whole grid with «todavía no
 * hay datos».
 */
function hasNothingToDraw<T extends object>(
  list: ListViewProps<T>,
  present: ListPresent,
  folded: Pivot | undefined,
): boolean {
  /* A range without records must keep its navigation, or the user cannot go back. */
  const isNavigable =
    (present === "calendar" && list.calendar?.onRangeChange !== undefined) ||
    (present === "timeline" && list.timeline?.onRangeChange !== undefined) ||
    (present === "map" && list.faces?.some((face) => face.id === present) === true);
  if (isNavigable) return false;
  /* The first record of an empty list is written in the table, not under a sentence
     saying there is nothing. */
  if (present === "table" && list.create?.draft != null) return false;
  const grid = present === "chart" ? list.chart?.folded : folded;
  if (grid !== undefined) return pivotIsEmpty(grid);
  /* Closed groups the server counted are not «nothing»: their rows are read when
     each opens, so there may be none in hand. */
  return list.items.length === 0 && (list.group?.piles ?? []).length === 0;
}
