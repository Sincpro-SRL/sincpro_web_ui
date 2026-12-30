"use client";

import type { WindowedRow } from "@sincpro/web-ui/primitives/table/rowWindow";
import { type HTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { useKeyboard } from "react-aria";
import { flushSync } from "react-dom";

/** What can take the focus in a row. Filtered again in `stopsIn`: React Aria's hidden form
 *  mirrors (a `<select>` behind a `Select`, an `<input hidden>` in a date picker) match this
 *  and are not stops. */
const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]';

/** What `Tab` stops on inside `scope` of a row: focusable, and not a hidden form mirror.
 *
 *  Context: NOT filtered by `aria-hidden` / `inert`. While a list is open (a tags field, a
 *  picker) React Aria hides everything outside it that way — the rest of the row included —
 *  and the row then looked as if its open control were its last: `Tab` added a new row from
 *  the middle of this one. The mirrors carry their own marks instead. */
function stopsIn(row: HTMLElement, scope: string): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>(scope)].filter(
    (control) =>
      control.tabIndex >= 0 &&
      control.closest("[hidden], [data-react-aria-prevent-focus]") === null,
  );
}

/** The controls of the editable cells of a row, in tab order. */
function editStops(row: HTMLElement): HTMLElement[] {
  return stopsIn(row, `[data-edit] :is(${FOCUSABLE})`);
}

/** The first control of a row being edited: the first one in an editable cell, else
 *  anything focusable in the row (a column without `edit` may still hold a button). */
export function firstControl(row: HTMLElement): HTMLElement | null {
  return editStops(row)[0] ?? stopsIn(row, FOCUSABLE)[0] ?? null;
}

/** The last control of a row being edited — where `Shift+Tab` from the next row lands. */
export function lastControl(row: HTMLElement): HTMLElement | null {
  return editStops(row).at(-1) ?? stopsIn(row, FOCUSABLE).at(-1) ?? null;
}

/** Whether a `Tab` leaves its row: pressed in the last control of its cells, or in the first one
 *  backwards. One pressed in a list open over the page is that list's. */
function leavesBy(event: {
  shiftKey: boolean;
  target: EventTarget;
  currentTarget: EventTarget;
}): boolean {
  const { target, currentTarget } = event;
  if (!(target instanceof Node) || !(currentTarget instanceof HTMLElement)) return false;
  const stops = editStops(currentTarget);
  return (event.shiftKey ? stops[0] : stops.at(-1))?.contains(target) === true;
}

/** Keys a control inside the row already answers with `Enter`: a button presses, a
 *  link follows, a text area breaks the line, an open list picks its option. */
function ownsEnter(target: EventTarget): boolean {
  return (
    target instanceof Element &&
    target.closest(
      'button, a[href], textarea, [role="button"], [role="combobox"][aria-expanded="true"]',
    ) !== null
  );
}

/**
 * Whatever the control in hand has still to say is written, and the focus goes back to its row: what
 * its key made it choose —a picker, with `Tab`—, and what it writes only when it is left, as a
 * number does. A row that is closed before that loses it, and nothing says so.
 */
export function settle(row: HTMLElement | null | undefined): void {
  flushSync(() => {});
  row?.focus();
}

export type RowKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

/** What the keys and the presses of a row run, by its id: one set for the whole table. */
export type EditRowHandlers = {
  /** The row's node while it is drawn, `null` when it goes. */
  readonly onDrawn: (id: string, node: HTMLElement | null) => void;
  readonly onStart: (id: string, viaKeyboard: boolean) => void;
  /** `refocus`: by the keyboard, so the focus stays on the row. */
  readonly onCommit: (id: string, refocus: boolean) => void;
  readonly onCancel: (id: string) => void;
  readonly onMove: (id: string, key: RowKey) => void;
  readonly onFocusRow: (id: string) => void;
  /** `Tab` left the row by one of its edges. `true` = the table took it (opened another
   *  row, added one); `false` = the browser moves the focus as usual. */
  readonly onTabOut: (id: string, direction: "next" | "prev") => boolean;
};

/**
 * One body row. Its own component so that it can hold React Aria's `useKeyboard`
 * (a hook per row) and the timer that decides whether the focus really left it.
 * The same row is a `<tr>` in the table and an `<li>` in the stacked list — and the row
 * of a new record in `DataTable`: one keyboard model, three shapes.
 */
export function EditRow({
  as,
  id,
  handlers,
  isOperable,
  isEditing,
  isTabStop,
  className,
  windowed,
  children,
}: {
  as: "tr" | "li";
  id: string;
  handlers: EditRowHandlers;
  /** A press or a key opens it. Without it the row has no stop: there is nothing to do on it. */
  isOperable: boolean;
  isEditing: boolean;
  /** It holds the one tab stop of the body. */
  isTabStop: boolean;
  className: string;
  /** Past a few hundred rows the table draws only the ones in view (`rowWindow`): this row's
   *  measure, its index, and the focus that keeps it drawn. */
  windowed?: WindowedRow | undefined;
  children: ReactNode;
}) {
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stay = () => {
    if (leaving.current !== null) clearTimeout(leaving.current);
    leaving.current = null;
  };
  useEffect(() => stay, []);

  /* React Aria's `useKeyboard` stops the propagation of what it handles and lets
     the rest through (`continuePropagation`), so an `Escape` the row did not use
     still reaches the dialog or the drawer around the table. */
  const { keyboardProps } = useKeyboard({
    isDisabled: !isOperable,
    onKeyDown: (event) => {
      if (!isEditing) {
        /* Only on the row itself: a link drawn inside a reading cell keeps its
           own `Enter`. */
        if (event.target !== event.currentTarget) return event.continuePropagation();
        if (event.key === "Enter" || event.key === "F2") {
          event.preventDefault();
          handlers.onStart(id, true);
          return;
        }
        if (
          event.key === "ArrowDown" ||
          event.key === "ArrowUp" ||
          event.key === "Home" ||
          event.key === "End"
        ) {
          event.preventDefault();
          handlers.onMove(id, event.key);
          return;
        }
        return event.continuePropagation();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        handlers.onCancel(id);
        return;
      }
      /* On its way UP, once the control has heard it: closed on the way down, the row took its
         picker away with the option it had marked. What the table takes goes no further — a modal
         would move the focus once more. */
      if (event.key === "Tab" && leavesBy(event)) {
        if (handlers.onTabOut(id, event.shiftKey ? "prev" : "next")) {
          event.preventDefault();
          return;
        }
      }
      event.continuePropagation();
    },
  });

  const props: HTMLAttributes<HTMLElement> & { "data-row-id": string } = {
    ...keyboardProps,
    /* `Enter` commits in the CAPTURE phase: React Aria's number field answers
         `Enter` itself and stops it, so it would never bubble up to the row. Taking
         it on the way down —and only from the row's own cells, not from a list
         open in a portal— commits from any control. Focusing the row first lets
         that field write the value it was holding (it commits on blur). */
    onKeyDownCapture: isEditing
      ? (event) => {
          if (event.nativeEvent.isComposing) return;
          if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target))
            return;
          if (event.key !== "Enter") return;
          if (ownsEnter(event.target)) return;
          event.preventDefault();
          event.stopPropagation();
          handlers.onCommit(id, true);
        }
      : undefined,
    ...(isOperable
      ? {
          /* While it is being edited the row itself is not a stop: `Shift+Tab`
               from its first control leaves it (and commits) instead of landing on
               the row it is already in. */
          tabIndex: isTabStop && !isEditing ? 0 : -1,
          "aria-keyshortcuts": isEditing ? undefined : "Enter F2",
          onFocus: () => {
            stay();
            handlers.onFocusRow(id);
          },
          onBlur: isEditing
            ? () => {
                /* Commit only if the focus left the WHOLE row — and the row is
                     not only its DOM. A `Select`'s list opens in a portal, outside
                     the `<tr>`, so "the next focused element is not inside" would
                     close the row the moment its list opened. The focus event of a
                     portal still bubbles through React's tree back to this row, so
                     the commit waits one tick: if the focus landed anywhere that
                     belongs to the row, `onFocus` above cancels it. */
                stay();
                leaving.current = setTimeout(() => {
                  leaving.current = null;
                  handlers.onCommit(id, false);
                }, 0);
              }
            : undefined,
          onClick: isEditing ? undefined : () => handlers.onStart(id, false),
        }
      : {}),
    className,
    "data-row-id": id,
  };
  if (windowed !== undefined) {
    /* The row that holds the focus stays drawn wherever it scrolls: a control being written
       in must not be unmounted under the person's hands. */
    const own = props.onFocus;
    props.onFocus = (event) => {
      windowed.onFocus(event);
      own?.(event);
    };
  }

  return as === "li" ? (
    <li ref={(node) => handlers.onDrawn(id, node)} {...props}>
      {children}
    </li>
  ) : (
    <tr
      ref={(node) => {
        handlers.onDrawn(id, node);
        windowed?.ref(node);
      }}
      data-index={windowed === undefined ? undefined : windowed["data-index"]}
      aria-rowindex={windowed === undefined ? undefined : windowed["aria-rowindex"]}
      {...props}
    >
      {children}
    </tr>
  );
}
