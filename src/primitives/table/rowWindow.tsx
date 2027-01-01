"use client";

import { usePrinting } from "@sincpro/web-ui/foundations/print";
import { SHOW_ROW } from "@sincpro/web-ui/primitives/table/showRow";
import {
  useVirtualizer,
  useWindowVirtualizer,
  type Virtualizer,
} from "@tanstack/react-virtual";
import {
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  ROW WINDOW — the rows of a `<table>` that are worth drawing.
 *
 *  Context: `DataTable` drew every row it got. A page of eighty is nothing; a
 *  «load more» that reached three thousand was three thousand rows of cells,
 *  copy buttons and editors, and the tab froze. web-framework put a ceiling on
 *  «load more» and kept the pages BECAUSE of it. This is what lifts the ceiling.
 *
 *  ── It stays a `<table>` ────────────────────────────────────────────
 *
 *  `SheetTable` positions `<div>` rows absolutely. A list cannot: its columns
 *  size themselves from the content, its header sticks with `position: sticky`
 *  and its rows carry the row semantics a screen reader walks. So the rows that
 *  are NOT drawn become one spacer row above and one below — real height, no
 *  content, `aria-hidden` —, and the table says how many rows it really has
 *  (`aria-rowcount`) and where each drawn one sits (`aria-rowindex`).
 *
 *  ── The scroller is found, not declared ─────────────────────────────
 *
 *  A list inside `AppFrame` scrolls with the PAGE — that is what keeps the
 *  application bar, the list bar and the header stuck one under the other. The
 *  same list inside a composer panel or a `Peek` scrolls inside THAT box, and a
 *  `DataTable` with `height` scrolls inside its own. The nearest ancestor that
 *  really scrolls vertically is the one; none means the page. Giving the table a
 *  scroll box of its own instead would break the sticky stack — the trap
 *  AGENTS.md writes down for `overflow-hidden`.
 *
 *  ── Only past a size ────────────────────────────────────────────────
 *
 *  Under `WINDOW_FROM` rows everything is drawn, as before: the browser's find,
 *  printing and a row that is always there are worth more than the few
 *  milliseconds saved on a page of eighty. Over it, the find of the browser only
 *  sees what is drawn — the search bar is how a set that large is searched. PRINTING it
 *  draws every row for as long as the paper takes (`usePrinting`).
 *
 *  ── What has focus stays drawn ──────────────────────────────────────
 *
 *  A cell being edited, a copy button just pressed: if its row scrolled out and
 *  got unmounted, the focus would fall to `<body>` and the popover with it. The
 *  last row that took focus is always kept in the window, wherever it is.
 *  Tabbing forward works without help: the next row is in the overscan, the
 *  browser scrolls it into view, and the window follows. It is kept by its key:
 *  the «load more» that is pressed from the keyboard goes down as its rows
 *  arrive, and it is the one pressed again.
 *
 *  ── It takes over without moving the page ───────────────────────────
 *
 *  A table that grows past the size was drawn whole. Cut at once, the page was
 *  shorter for an instant, the browser brought the scroll up to where it ended,
 *  and whoever asked for fifty rows more was left a hundred rows up. So every
 *  row stays until the window knows where it is, and the ones that leave give it
 *  their real height first.
 * ==================================================================== */

/** From how many rows the table draws only the ones in view. */
export const WINDOW_FROM = 200;

/** A first guess of a row's height; each drawn row is measured after. */
const ESTIMATE = 36;
/** Rows drawn beyond each edge of the view. */
const OVERSCAN = 10;
/** Rows drawn before the scroller is known — the first frame only. */
const FIRST_FRAME = 40;
/** Up to how many rows a table that outgrew `WINDOW_FROM` is drawn whole once more. */
const TAKEN_OVER_TO = 2 * WINDOW_FROM;

/** What a drawn row has to carry: spread on its `<tr>`. Its functions are the same on every
 *  render: a row that says the same is not drawn again because the window moved. */
export type WindowedRow = {
  ref: (node: HTMLTableRowElement | null) => void;
  "data-index": number;
  "aria-rowindex": number;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
};

/** Before the scroller is known there is nothing to measure against. */
const notMeasured = () => {};

type Scroller = HTMLElement | "page";

/** The nearest ancestor that scrolls vertically, or the page. */
function scrollerOf(node: HTMLElement): Scroller {
  for (let element = node.parentElement; element !== null; element = element.parentElement) {
    if (element === document.body || element === document.documentElement) break;
    const { overflowY } = getComputedStyle(element);
    const scrolls = overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay";
    /* A box that is `overflow-auto` only because the table is WIDER than it grows with
       its content and never scrolls down: it is not the one. */
    if (scrolls && element.scrollHeight > element.clientHeight + 1) return element;
  }
  return "page";
}

const scrolledTo = (scroller: Scroller): number =>
  scroller === "page" ? window.scrollY : scroller.scrollTop;

/** Takes the scroll to `place` when the browser brought it up by itself: rows that leave take
 *  their height with them until their spacer is in, and the page may be measured in between. */
function keepPlace(scroller: Scroller, place: number): void {
  if (place - scrolledTo(scroller) <= 1) return;
  (scroller === "page" ? window : scroller).scrollTo({ top: place, behavior: "instant" });
}

/** Where the body starts inside the scroller's content — what the window counts from. */
function offsetIn(body: HTMLElement, scroller: Scroller): number {
  const top = body.getBoundingClientRect().top;
  if (scroller === "page") return top + scrolledTo(scroller);
  return top - scroller.getBoundingClientRect().top + scrolledTo(scroller);
}

/**
 * Which rows of `count` to draw. Spread `body` on the `<tbody>`, draw `rows` in the
 * order given — `windowed(i)` on each one's `<tr>` — with `pad(...)` between them, and
 * pass `rowCount` to the table.
 *
 * `rowsBefore` is how many rows the table has above the body (the header), so the
 * `aria-rowindex` of the rows counts from there.
 */
export function useRowWindow({
  count,
  rowsBefore = 1,
  getKey,
}: {
  count: number;
  rowsBefore?: number;
  getKey: (index: number) => string;
}): {
  on: boolean;
  body: { ref: RefObject<HTMLTableSectionElement | null>; style?: CSSProperties };
  /** The indices to draw, in order. All of them when the window is off. */
  rows: readonly { index: number; start: number; end: number }[];
  windowed: (index: number) => WindowedRow | undefined;
  /** The spacer that stands for the rows not drawn before `start`. */
  pad: (from: number, to: number, columns: number, key: string) => ReactNode;
  /** The spacer after the last drawn row. */
  tail: (columns: number) => ReactNode;
  /** Scrolls row `index` into the window, so it gets drawn — for a jump past what is drawn
   *  (`Home`, `End`, «take me to it»). Nothing when the window is off: every row is there. */
  reveal: (index: number) => void;
} {
  /* Paper does not scroll: every row is drawn while the page is taken to it. */
  const printing = usePrinting();
  const on = count >= WINDOW_FROM && !printing;
  const body = useRef<HTMLTableSectionElement>(null);
  const [scroller, setScroller] = useState<Scroller | null>(null);
  const [margin, setMargin] = useState(0);
  /* Every row is drawn: there was no window until now. */
  const [isWhole, setWhole] = useState(!on);
  const heights = useRef(new Map<string, number>());
  const place = useRef<number | null>(null);
  const pinned = useRef<{ key: string; index: number } | null>(null);
  const keyOf = useRef(getKey);
  const keepDrawn = useCallback((event: FocusEvent<HTMLElement>) => {
    const index = Number(event.currentTarget.dataset["index"]);
    pinned.current = { key: keyOf.current(index), index };
  }, []);
  /** Where the row that has the focus is now: the ones that arrived above it moved it. */
  const pinnedAt = (): number | null => {
    const row = pinned.current;
    if (row === null) return null;
    if (row.index < count && getKey(row.index) === row.key) return row.index;
    for (let index = 0; index < count; index += 1) {
      if (getKey(index) !== row.key) continue;
      row.index = index;
      return index;
    }
    return null;
  };

  const options = {
    count,
    estimateSize: (index: number) => heights.current.get(getKey(index)) ?? ESTIMATE,
    overscan: OVERSCAN,
    scrollMargin: margin,
    getItemKey: getKey,
    rangeExtractor: (range: { startIndex: number; endIndex: number }) => {
      const first = Math.max(0, range.startIndex - OVERSCAN);
      const last = Math.min(count - 1, range.endIndex + OVERSCAN);
      const out: number[] = [];
      for (let index = first; index <= last; index += 1) out.push(index);
      const keep = pinnedAt();
      if (keep !== null && (keep < first || keep > last)) {
        out.push(keep);
        out.sort((one, other) => one - other);
      }
      return out;
    },
  };
  /* Called in the same run as the scroll it answers, once the rows were changed: nobody else can
     have moved the page since it was read. */
  const kept = (
    { scrollOffset }: Pick<Virtualizer<Element, HTMLTableRowElement>, "scrollOffset">,
    isScrolling: boolean,
  ) => {
    if (isScrolling && scroller !== null && scrollOffset !== null)
      keepPlace(scroller, scrollOffset);
  };
  const inBox = useVirtualizer<HTMLElement, HTMLTableRowElement>({
    ...options,
    onChange: kept,
    enabled: on && scroller !== null && scroller !== "page",
    getScrollElement: () => (scroller === null || scroller === "page" ? null : scroller),
  });
  const inPage = useWindowVirtualizer<HTMLTableRowElement>({
    ...options,
    onChange: kept,
    enabled: on && scroller === "page",
  });
  const virtualizer = scroller === "page" ? inPage : inBox;
  const inView = on && scroller !== null ? virtualizer.getVirtualItems() : [];
  const isTakingOver = isWhole && on && inView.length === 0 && count <= TAKEN_OVER_TO;

  /* Every render, before paint: which box scrolls and where the body starts in it. The
     window re-renders on scroll, so what moves above the table — metrics that loaded,
     chips that wrapped — is caught on the next one. Set only on a real change: each set
     is one more render. No dependency list on purpose: what it measures is the layout,
     which no prop of this hook describes; it settles because it sets only on a change. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    keyOf.current = getKey;
    const node = body.current;
    if (!on && !isWhole) setWhole(true);
    if (!on || node === null) return;
    const found = scrollerOf(node);
    if (found !== scroller) setScroller(found);
    const at = offsetIn(node, found);
    if (Math.abs(at - margin) > 1) setMargin(at);

    if (isTakingOver) {
      place.current = scrolledTo(found);
      for (const row of node.querySelectorAll<HTMLElement>(":scope > tr[data-index]")) {
        const index = Number(row.dataset["index"]);
        const key = getKey(index);
        heights.current.set(key, row.getBoundingClientRect().height);
        if (row.contains(document.activeElement)) pinned.current = { key, index };
      }
      return;
    }
    if (place.current !== null) keepPlace(found, place.current);
    place.current = null;
    if (isWhole && inView.length > 0) setWhole(false);
  });

  /* «Take me to line 1 500» (`goToRow`), from a list of what is wrong that is not this table's:
     asked of the body itself, because only the window knows where a row it does not draw is. */
  useEffect(() => {
    const node = body.current;
    if (!on || node === null) return;
    const bring = (event: Event) => {
      const wanted = (event as CustomEvent<string>).detail;
      for (let index = 0; index < count; index += 1) {
        if (getKey(index) !== wanted) continue;
        event.preventDefault();
        virtualizer.scrollToIndex(index, { align: "center" });
        return;
      }
    };
    node.addEventListener(SHOW_ROW, bring);
    return () => node.removeEventListener(SHOW_ROW, bring);
  });

  const all = () =>
    Array.from({ length: count }, (_, index) => ({
      index,
      start: index * ESTIMATE,
      end: (index + 1) * ESTIMATE,
    }));

  /* The positions come back in the scroller's coordinates; the spacers live inside the
     body, so they are counted from where it starts. */
  const rows =
    !on || isTakingOver
      ? all()
      : scroller === null
        ? all().slice(0, FIRST_FRAME)
        : inView.map((item) => ({
            index: item.index,
            start: item.start - margin,
            end: item.end - margin,
          }));
  const measure =
    scroller === null || isTakingOver ? notMeasured : virtualizer.measureElement;
  const total = !on ? 0 : scroller === null ? count * ESTIMATE : virtualizer.getTotalSize();

  const spacer = (height: number, columns: number, key: string) =>
    height <= 0 ? null : (
      <tr key={key} aria-hidden style={{ height }}>
        <td colSpan={columns} className="p-0" />
      </tr>
    );

  return {
    on,
    /* The window keeps its place by itself. Left to the browser, it holds still whatever it
       picked in view: the button that brings more rows, which goes down with them. */
    body: { ref: body, ...(on ? { style: { overflowAnchor: "none" } } : {}) },
    rows,
    windowed: (index) =>
      !on
        ? undefined
        : {
            ref: measure,
            "data-index": index,
            "aria-rowindex": index + rowsBefore + 1,
            onFocus: keepDrawn,
          },
    pad: (from, to, columns, key) => (on ? spacer(to - from, columns, key) : null),
    tail: (columns) => {
      if (!on || isTakingOver) return null;
      const end = rows.length === 0 ? 0 : rows[rows.length - 1]!.end;
      return spacer(total - end, columns, "\u0000tail");
    },
    reveal: (index) => {
      if (on && scroller !== null) virtualizer.scrollToIndex(index, { align: "auto" });
    },
  };
}
