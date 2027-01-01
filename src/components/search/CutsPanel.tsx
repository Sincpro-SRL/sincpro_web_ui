"use client";

import { fold } from "@sincpro/web-ui/components/search/fold";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { CheckMark } from "@sincpro/web-ui/primitives/field/Checks";
import type { MenuGroup, MenuOption } from "@sincpro/web-ui/primitives/menu/Menu";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import {
  ChevronRight,
  Layers,
  ListFilter,
  type LucideIcon,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import {
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { mergeProps, Overlay, useOverlay, useOverlayPosition } from "react-aria";

/** A column of the cuts panel. Either a list of options, or a piece that
 *  draws itself — grouping stopped being a list of checkboxes the day it
 *  became N ordered levels, but it is still the same question as the
 *  filters and that is why it stays in the same panel. */
export type CutsColumn = {
  title: string;
  /** Said once beside the title, so the three columns are told apart before they are read. */
  icon: LucideIcon;
  groups?: readonly MenuGroup[];
  /** Its options are cuts, on or off — the filters. Otherwise they are actions (a favourite
   *  is applied, not ticked) and carry their own icon. */
  checks?: boolean;
  content?: ReactNode;
  onSelect?: (id: string) => void;
};

/** A column of the panel longer than this gets a box to narrow it — and the keyboard a letter. */
const FIND_AFTER = 8;

/** A column with no options is not a column: the trigger would appear and the
 *  panel would open blank. Passing `[]` is what whoever has a list that
 *  declares no cut does, and it has to read the same as passing nothing. */
const hasOptions = (
  groups: readonly MenuGroup[] | undefined,
): groups is readonly MenuGroup[] =>
  groups?.some((group) => group.options.length > 0) === true;

/** The columns a bar has: its filters, its grouping and its favourites, those it was given. */
export function cutsColumnsOf(
  {
    filters,
    grouping,
    favorites,
    onFilterSelect,
    onFavoriteSelect,
  }: {
    filters?: readonly MenuGroup[];
    grouping?: ReactNode;
    favorites?: readonly MenuGroup[];
    onFilterSelect?: (id: string) => void;
    onFavoriteSelect?: (id: string) => void;
  },
  close: () => void,
  copy: UiCopy,
): readonly CutsColumn[] {
  const columns: CutsColumn[] = [];
  if (hasOptions(filters))
    columns.push({
      title: copy.search.filters,
      icon: ListFilter,
      groups: filters,
      checks: true,
      onSelect: onFilterSelect,
    });
  if (grouping !== undefined)
    columns.push({ title: copy.search.groupBy, icon: Layers, content: grouping });
  if (hasOptions(favorites))
    columns.push({
      title: copy.search.favorites,
      icon: Star,
      groups: favorites,
      /* A favourite is a gesture, not a cut to tick beside others: the panel has done its
         part, and left open it covers the window «Save this search…» opens. */
      onSelect: (id) => {
        close();
        onFavoriteSelect?.(id);
      },
    });
  return columns;
}

/**
 * THE PANEL IS A LAYER, and Escape closes the layer on top — only that one.
 *
 * It listened for Escape and for a click outside on `document`, without stopping either.
 * Inside a dialog —the «Buscar más…» chooser, a composer modal— the dialog (React Aria's
 * `ModalOverlay`, which answers inside the React tree) closed FIRST, then the panel: whoever
 * pressed Escape to put the panel away lost the chooser. React Aria did not know the panel
 * sat on top of the dialog. Now it does: `useOverlay` puts the panel on React Aria's stack
 * of layers, the same one a `Select` or a `Picker` popover is on, so Escape and a press
 * outside close the top layer and leave the dialog open. A press inside the bar is not
 * «outside» (the button toggles, the input keeps typing).
 */
export function useCutsPanel(bar: RefObject<HTMLElement | null>) {
  const [isOpen, setOpen] = useState(false);
  /** The panel was opened from the keyboard (Alt+↓, or Enter on the funnel): its first option
   *  takes the focus, or the keys that opened it would have nothing to move through. */
  const isFromKeys = useRef(false);
  /** What a long column of the panel is narrowed to, by the column's title. */
  const [narrowedTo, setNarrowedTo] = useState<Readonly<Record<string, string>>>({});
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  const dismiss = () => setOpen(false);
  const close = () => {
    /* The focus goes back to the button that opened it — but only if it was inside the panel
       (Escape): a press elsewhere already put it where the person wanted. */
    const hadFocus = box.current?.contains(document.activeElement) === true;
    dismiss();
    if (hadFocus) button.current?.focus();
  };
  const { overlayProps } = useOverlay(
    {
      isOpen,
      onClose: close,
      isDismissable: true,
      shouldCloseOnInteractOutside: (element) => bar.current?.contains(element) !== true,
    },
    box,
  );
  /* The panel floats in the page's overlay layer (`Overlay`, a portal React Aria stacks with
     dialogs), placed against the field: a list's bar clips its search box sideways
     (`ListingBar`, so the field never paints over «1–80») and a page may clip its card, and a
     panel drawn inside them was cut wherever it outgrew the field. Placed this way it is as
     wide as `--container-cuts`, inside the screen, toward the side with room. */
  /* It hangs from the FUNNEL that opened it, its end on the funnel's end: hung from the field's
     edge, a bar as wide as the page opened it a screen away from the hand that asked. Near the
     left edge, React Aria slides it back inside the screen. */
  const { overlayProps: positionProps } = useOverlayPosition({
    targetRef: button,
    overlayRef: box,
    placement: "bottom end",
    offset: 4,
    containerPadding: 16,
    shouldFlip: false,
    isOpen,
  });
  useEffect(() => {
    if (!isOpen || !isFromKeys.current) return;
    isFromKeys.current = false;
    const frame = window.requestAnimationFrame(() => {
      box.current
        ?.querySelector<HTMLElement>(
          "[data-cuts-column] button:not([disabled]), [data-cuts-column] input, button:not([disabled])",
        )
        ?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  return {
    isOpen,
    id,
    button,
    box,
    layerProps: mergeProps(overlayProps, positionProps),
    narrowedTo,
    narrow: (title: string, text: string) =>
      setNarrowedTo((before) => ({ ...before, [title]: text })),
    close,
    dismiss,
    /** Opened from the keyboard: its first option takes the focus. */
    openFromKeys: () => {
      isFromKeys.current = true;
      setOpen(true);
    },
    toggle: (from: "keys" | "pointer") => {
      if (!isOpen && from === "keys") isFromKeys.current = true;
      /* Safari leaves a pressed button without the focus, and Escape is heard from it. */
      if (!isOpen && from === "pointer") button.current?.focus();
      setOpen((before) => !before);
    },
    /* With the focus still in the bar (the input, the button) and the panel open, Escape is
       the panel's too — used up the same way, so it does not reach the dialog either. With the
       panel closed, Escape is not the bar's and goes on to whoever owns it. */
    closeOnEscape: (event: ReactKeyboardEvent) => {
      if (event.key !== "Escape" || !isOpen || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      button.current?.focus();
    },
  };
}

export type CutsPanelControl = ReturnType<typeof useCutsPanel>;

/**
 * THE PANEL FROM THE KEYBOARD. ↑ ↓ go through a column's options (and wrap), ← → jump to the
 * next column at the same height, Home / End to its ends, a letter to the next option that
 * starts with it, Space ticks — it is a button. Tab still goes through everything, in order.
 * It was Tab, option by option, through three columns: forty presses to reach a favourite.
 */
function walkPanel(event: ReactKeyboardEvent<HTMLDivElement>) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const here = event.target as HTMLElement;
  const columnsNow = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("[data-cuts-column]"),
  ];
  const stops = (column: Element) =>
    [...column.querySelectorAll<HTMLElement>("button:not([disabled])")].filter(
      (one) => one.getClientRects().length > 0,
    );
  const column = here.closest("[data-cuts-column]");
  if (column === null) return;
  /* In a column's box only ↓ is the panel's: the rest is writing. */
  if (here.tagName === "INPUT") {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      stops(column)[0]?.focus();
    }
    return;
  }
  if (here.tagName !== "BUTTON") return;
  const list = stops(column);
  const at = list.indexOf(here);
  const go = (one: HTMLElement | undefined) => {
    if (one === undefined) return;
    event.preventDefault();
    one.focus();
  };
  if (event.key === "ArrowDown") go(list[(at + 1) % list.length]);
  else if (event.key === "ArrowUp") go(list[(at - 1 + list.length) % list.length]);
  else if (event.key === "Home") go(list[0]);
  else if (event.key === "End") go(list[list.length - 1]);
  else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const next =
      columnsNow[
        columnsNow.indexOf(column as HTMLElement) + (event.key === "ArrowRight" ? 1 : -1)
      ];
    if (next === undefined) return;
    const there = stops(next);
    go(there[Math.min(Math.max(at, 0), there.length - 1)]);
  } else if (event.key.length === 1 && event.key !== " ") {
    const letter = fold(event.key);
    const after = [...list.slice(at + 1), ...list.slice(0, at + 1)];
    go(after.find((one) => fold(one.textContent?.trim() ?? "").startsWith(letter)));
  }
}

function Option({
  option,
  checks,
  onSelect,
}: {
  option: MenuOption;
  checks: boolean;
  onSelect?: (id: string) => void;
}) {
  const Icon = option.icon;
  const toggles = checks || option.checked !== undefined;
  return (
    <button
      type="button"
      disabled={option.disabled}
      onClick={() => onSelect?.(option.id)}
      aria-pressed={toggles ? option.checked === true : undefined}
      className="flex w-full items-start gap-2 rounded-ui-option px-1.5 py-1 text-left transition-colors duration-(--duration-instant) disabled:pointer-events-none disabled:opacity-45 hover:bg-ui-option-active"
    >
      {/* The mark column always exists: without it, ticking an option shifts all the text
          and the panel jumps, and an action's label starts under its column's title text.
          A cut is a MULTIPLE choice, so its mark is `Checkbox`'s box — a ring that turned
          into a dot read as a radio, one of many, the opposite of what the column does. */}
      <span className="mt-0.5 flex size-(--size-icon-sm) shrink-0 items-center justify-center">
        {toggles ? (
          <CheckMark on={option.checked === true} />
        ) : Icon === undefined ? null : (
          <Icon className="size-(--size-icon-sm) text-muted" strokeWidth={2} aria-hidden />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span
            className={`truncate text-meta ${option.checked === true ? "font-medium text-ink" : "text-ink"}`}
          >
            {option.label}
          </span>
          {option.badge === undefined ? null : (
            <span className="inline-flex shrink-0 items-center rounded-pill border border-warn/30 bg-warn/10 px-2 py-0.5 text-micro text-warn">
              {option.badge}
            </span>
          )}
        </span>
        {/* Two lines and not one: cut at one, «todavía no se enviaron al S…» hid the very
            word that said what the filter does. */}
        {option.hint === undefined ? null : (
          <span className="mt-0.5 line-clamp-2 text-micro text-muted" title={option.hint}>
            {option.hint}
          </span>
        )}
      </span>
    </button>
  );
}

/** A panel group. Collapsible when it asks —a date, which brings eleven
 *  options— and open from the start if it already has something ticked: otherwise what is set
 *  stays hidden behind a chevron and you have to guess where it is. */
function Group({
  group,
  first,
  checks,
  onSelect,
  forceOpen = false,
}: {
  group: MenuGroup;
  first: boolean;
  checks: boolean;
  onSelect?: (id: string) => void;
  /** The column is being searched: what matches is shown, folded or not. */
  forceOpen?: boolean;
}) {
  const active = group.options.some((one) => one.checked === true);
  const [unfolded, setOpen] = useState(active);
  const open = unfolded || forceOpen;

  const options = (
    <>
      {group.options.map((one) => (
        <Fragment key={one.id}>
          {one.divider === true ? (
            <div className="my-1 h-px bg-line" role="separator" />
          ) : null}
          <Option option={one} checks={checks} onSelect={onSelect} />
        </Fragment>
      ))}
    </>
  );

  return (
    <div className="flex flex-col gap-0.5">
      {first ? null : <div className="my-1 h-px bg-line" role="separator" />}
      {group.label === undefined ? null : group.collapsible !== true ? (
        /* The group's label goes in the TEXT column, not the edge one. The column's title
           is the step above (the section, with its icon); this one is a step down: the
           quiet size, and the same gap as the mark so that «mostrar sólo» starts where
           «traídos» starts. */
        <div className="flex items-center gap-2 px-1.5 pt-1 pb-0.5 text-micro text-muted">
          <span className="size-(--size-icon-sm) shrink-0" aria-hidden />
          {group.label}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex items-center gap-2 rounded-ui-option px-1.5 py-1 text-left transition-colors duration-(--duration-instant) hover:bg-ui-option-active"
        >
          <ChevronRight
            className={`size-(--size-icon-sm) shrink-0 text-muted transition-transform duration-(--duration-instant) ${
              open ? "rotate-90" : ""
            }`}
            strokeWidth={2}
            aria-hidden
          />
          <span
            className={`min-w-0 flex-1 truncate text-meta ${active ? "font-medium text-ink" : "text-ink"}`}
          >
            {group.label}
          </span>
          {/* How many cuts it has set, without opening it. */}
          {!active ? null : (
            <Count value={group.options.filter((one) => one.checked === true).length} />
          )}
        </button>
      )}
      {group.collapsible === true && !open ? null : (
        <div
          className={
            group.collapsible === true
              ? "flex flex-col gap-0.5 pl-(--spacing-indent)"
              : "flex flex-col gap-0.5"
          }
        >
          {options}
        </div>
      )}
    </div>
  );
}

/** The cuts panel. On a wide screen the three columns are seen at
 *  once —which is exactly the point: building a cut without opening three things—;
 *  on a narrow one they stack by themselves and it ends up looking like a popover,
 *  which is exactly what is needed on a phone. «Wide» is the screen's, not the
 *  field's: the panel grows up to `--container-cuts` whatever the field measures. */
export function CutsPanel({
  panel,
  columns,
  onOpenBuilder,
}: {
  panel: CutsPanelControl;
  columns: readonly CutsColumn[];
  onOpenBuilder?: () => void;
}) {
  const copy = useUiCopy();
  return (
    <Overlay>
      <div
        {...panel.layerProps}
        ref={panel.box}
        id={panel.id}
        /* In the overlay layer, a modal around the bar (a dialog) makes everything outside
       itself inert — the panel included, since it is portalled out of the dialog's
       DOM. React Aria keeps the nodes marked as its top layer usable, as it does with
       its own popovers and live regions. */
        data-react-aria-top-layer=""
        data-ui="search.panel"
        /* A press inside it that gives no button the focus — on a title, and on any button in
           Safari — leaves it on the panel, where Escape is heard. */
        tabIndex={-1}
        onKeyDown={walkPanel}
        className="z-30 flex w-max max-w-(--container-cuts) flex-wrap overflow-hidden rounded-ui-popover outline-none border border-ui-popover-border bg-ui-popover shadow-ui-popover"
      >
        {columns.map((column, place) => {
          const total =
            column.groups?.reduce((count, group) => count + group.options.length, 0) ?? 0;
          const query = panel.narrowedTo[column.title] ?? "";
          const needle = fold(query.trim());
          const shown =
            needle === ""
              ? column.groups
              : column.groups
                  ?.map((group) => ({
                    ...group,
                    options: group.options.filter((option) =>
                      fold(`${option.label} ${option.hint ?? ""}`).includes(needle),
                    ),
                  }))
                  .filter((group) => group.options.length > 0);
          return (
            <div
              key={column.title}
              data-cuts-column=""
              className={`flex min-w-48 flex-1 flex-col ${
                place === 0 ? "" : "border-t border-line sm:border-t-0 sm:border-l"
              }`}
            >
              {/* The title is the column's heading, the top of the panel's three steps:
          section (ink, semibold, its icon) › group (quiet, muted) › option. It was
          the quiet size in muted, the same as the hints under it, so nothing said
          where «Filtros» ended and «Agrupar por» began. Both columns start the
          content at the same height. */}
              <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-1 text-meta font-semibold text-ink">
                <column.icon
                  className="size-(--size-icon-sm) shrink-0 text-muted"
                  strokeWidth={2}
                  aria-hidden
                />
                {column.title}
              </div>
              {/* A long column (grouping lists every field a model has) scrolls inside
          itself, so the panel never grows past the screen. */}
              {/* A long column —a model's every field, a year of dates— gets a box: typing
            narrows it, ↓ goes down into what is left. */}
              {column.content !== undefined || total <= FIND_AFTER ? null : (
                <div className="px-2 pb-1">
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => panel.narrow(column.title, event.target.value)}
                    placeholder={fillCopy(copy.search.findIn, {
                      column: column.title.toLowerCase(),
                    })}
                    aria-label={fillCopy(copy.search.findIn, {
                      column: column.title.toLowerCase(),
                    })}
                    className="h-(--size-control-sm) w-full rounded-control border border-ui-control-border bg-ui-control px-2 text-micro text-ink outline-none placeholder:text-muted focus:border-primary/60"
                  />
                </div>
              )}
              <div className="flex max-h-96 flex-col gap-0.5 overflow-y-auto p-1">
                {column.content ??
                  (shown === undefined || shown.length === 0 ? (
                    <p className="px-1.5 py-1 text-micro text-muted">{copy.menu.empty}</p>
                  ) : (
                    shown.map((group, at) => (
                      <Group
                        key={group.label ?? at}
                        group={group}
                        first={at === 0}
                        checks={column.checks === true}
                        onSelect={column.onSelect}
                        forceOpen={needle !== ""}
                      />
                    ))
                  ))}
              </div>
            </div>
          );
        })}

        {/* THE DOOR TO THE BUILDER, below and across the width of the three columns.

      The columns above are the questions somebody ALREADY THOUGHT OF —the named
      filters, a date's cuts, the favourites— and this one
      is the door to the ones nobody thought of. It goes outside them because it
      is not a cut that gets ticked: it is another screen.

      It was hidden as one more option inside the filters
      column, or simply was not there, and so the builder that
      exists could not be opened from the only place where somebody
      looked for it. */}
        {onOpenBuilder === undefined ? null : (
          <div className="w-full border-t border-line p-1.5">
            {/* An ACTION, and it reads as one: the quiet row it was looked like one more
            option of the columns above, and nobody found the builder behind it. */}
            <button
              type="button"
              data-ui="search.advanced"
              title={copy.search.openBuilder}
              onClick={() => {
                onOpenBuilder();
                panel.dismiss();
              }}
              className="flex w-full items-center gap-2 rounded-ui-option px-2 py-1.5 text-left text-meta font-medium text-primary transition-colors duration-(--duration-instant) hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
            >
              <SlidersHorizontal
                className="size-(--size-icon-sm)"
                strokeWidth={2}
                aria-hidden
              />
              {copy.search.advanced}
            </button>
          </div>
        )}
      </div>
    </Overlay>
  );
}
