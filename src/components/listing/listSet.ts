import type { Pile, PilesPaging } from "@sincpro/web-ui/foundations/grouping";

/**
 * The set as a presentation receives it — what a `List.Present` draws from, and what a
 * listing component draws when it is used on its own.
 *
 * Context: the built-in presentations do not each sort, group and wire selection on their
 * own; the list does it once and hands them the result. A presentation the application
 * writes gets the same hand-off, so a gallery is one more way of looking at the SAME set:
 * the bar's sort, the search's grouping, the selection and the rule of what a press on a
 * record does all hold, and switching to it and back loses none of them.
 *
 * It lives here, not in the view, so a listing component (`RecordCompare`, `FloorPlan`)
 * can take it without importing a view (`make doctor`). The view re-exports it.
 */

/**
 * What a press on ONE card does in this list, already bound to its record.
 *
 * Context: a board's own card replaced the built-in one and lost, with it, the rule of what
 * a press does — the application had to pass it by hand. It gets the same three ways as a
 * `List.Present` (`ListSet`), so a card written by the domain answers a click like the
 * list's own: `press` is the rule (choose, look or open, as the list decided); `peek` and
 * `open` are the two ways in, absent while the list is choosing.
 */
export type CardWays = {
  press?: () => void;
  peek?: () => void;
  open?: () => void;
};

export type ListSet<T> = {
  /** In the order the bar asks for. The page, when the list pages. */
  items: readonly T[];
  keyOf: (item: T) => string;
  /** Grouped: the piles, outermost level first, each with its sub-piles or its items.
   *  `null` when the list is not grouped — draw `items`. */
  piles: readonly Pile<T>[] | null;
  /** Whether a pile is open, with the same keys every presentation folds by. */
  isOpen: (pile: Pile<T>) => boolean;
  /** Folds or unfolds a pile — present when the list lets it. */
  toggle?: (pile: Pile<T>) => void;
  /** Asks for the next page of a pile that holds fewer records than it counts
   *  (`pile.items.length < pile.count`) — present when whoever keeps the data can. */
  more?: (pile: Pile<T>) => void;
  /** Turn a pile's page in place, keeping the same window as the table. */
  page?: (pile: Pile<T>, step: 1 | -1) => void;
  /** How the levels of piles page, when the first one was counted over the whole set: hand
   *  it to `pilesFoot(parent, piles, pilesPaging)` after the last pile of each level and
   *  draw `PileFootLine of="piles"` — the «Ver 50 grupos más» the built-in faces draw. */
  pilesPaging?: PilesPaging<T>;
  selection?: { count?: number; has: (id: string) => boolean; toggle: (id: string) => void };
  /** What a press on a record does in THIS list: choose it, look at it or open it, as the
   *  list decided (`onChoose`, `rowClick`). Call this from the body of a card or a marker. */
  press?: (item: T) => void;
  /** The two ways in, for a presentation that offers both buttons (👁 and ↗). Absent while
   *  the list is choosing. */
  peek?: (item: T) => void;
  open?: (item: T) => void;
};

/**
 * A set with no grouping and no pile folding: what a screen that is not a `List` hands a
 * listing component. The press, peek, open and selection stay the caller's, the same rules
 * `List.Present` already applies.
 */
export function plainListSet<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  ways: {
    selection?: ListSet<T>["selection"];
    press?: ListSet<T>["press"];
    peek?: ListSet<T>["peek"];
    open?: ListSet<T>["open"];
  } = {},
): ListSet<T> {
  return {
    items,
    keyOf,
    piles: null,
    isOpen: () => true,
    selection: ways.selection,
    press: ways.press,
    peek: ways.peek,
    open: ways.open,
  };
}
