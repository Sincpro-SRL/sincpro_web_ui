"use client";

import { type CalendarDate, parseDate } from "@internationalized/date";
import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { focusRing, recipe } from "@sincpro/web-ui/foundations/variants";
import { listOptionStyles } from "@sincpro/web-ui/primitives/field/aria";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useContext } from "react";
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarContext,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonthPicker,
  CalendarYearPicker,
  type DateValue as AriaDateValue,
  type Key,
  ListBox,
  ListBoxItem,
  RangeCalendar as AriaRangeCalendar,
  Select as AriaSelect,
  SelectValue,
  useLocale,
} from "react-aria-components";

/**
 * The month grid — on its own, or inside the popover of a date picker.
 *
 * Context: keyboard and screen reader behave like a native calendar because React Aria
 * implements the grid pattern (arrows move a day, PageUp/PageDown a month, Home/End the
 * week). The selected day is the system's `primary`, not the gold: the gold is for the ONE
 * action of a screen, and a calendar is not an action.
 *
 * The month and the year of the heading are two small selects: a birth date in 1987 or a
 * contract signed in 2019 is two picks away, not eighty presses of «previous month». They
 * are ALWAYS there, not behind a prop, because they cost nothing to the look — the words of
 * the heading become the buttons, same weight, same color, the arrows where they were — and
 * a prop is the one every app forgets on the one form (the birth date) that needed it.
 */

const navButton = recipe({
  extend: focusRing,
  base: "inline-flex size-(--size-control-sm) items-center justify-center rounded-control text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink pressed:bg-ink/10 disabled:text-line-strong",
});

const jumpTrigger = recipe({
  extend: focusRing,
  base: "inline-flex h-(--size-control-sm) items-center gap-1 rounded-control px-1.5 text-body font-semibold text-ink transition-colors duration-(--duration-instant) hover:bg-ink/6 pressed:bg-ink/10",
});

/* What `CalendarMonthPicker` and `CalendarYearPicker` hand over: the localized name of the
   field («mes», «año» — from `Intl`, so no copy entry), the shown month or year, and the
   choices around it. */
type JumpProps = {
  "aria-label": string;
  value: Key;
  onChange: (key: Key | null) => void;
  items: readonly { id: number; formatted: string }[];
};

/* A word of the heading that opens a list. `first-letter` needs a block box: Spanish month
   names are lower case, and a heading that starts «octubre» reads like a typo. */
function Jump({ "aria-label": label, value, onChange, items }: JumpProps) {
  return (
    <AriaSelect aria-label={label} value={value} onChange={onChange}>
      <AriaButton className={jumpTrigger}>
        <SelectValue className="inline-block first-letter:uppercase">
          {({ selectedText }) => selectedText}
        </SelectValue>
        <ChevronDown
          aria-hidden
          className="size-(--size-icon-sm) text-muted"
          strokeWidth={2.5}
        />
      </AriaButton>
      <Popover placement="bottom" className="min-w-(--trigger-width)">
        <ListBox items={items} className="max-h-[inherit] overflow-auto p-1 outline-0">
          {(item) => (
            <ListBoxItem id={item.id} textValue={item.formatted} className={listOptionStyles}>
              <span className="block tabular-nums first-letter:uppercase">
                {item.formatted}
              </span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

/* A century around the shown year: wide enough for a birth date or an old contract in one
   pick, and `min`/`max` clip it (a birth date with `max` = today lists back from today).
   The list opens scrolled to the shown year and typing «1987» jumps to it. */
const YEARS_LISTED = 100;

/** `jump` turns the heading into the month and year selects. Off only for two months side
 *  by side: their heading names a span («octubre – noviembre de 2026») that one month
 *  select cannot stand for. */
function Header({ jump }: { jump: boolean }) {
  const { direction } = useLocale();
  const [Prev, Next] =
    direction === "rtl" ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  return (
    <div className="mb-2 flex items-center gap-1">
      <AriaButton slot="previous" className={navButton}>
        <Prev aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
      </AriaButton>
      {jump ? (
        <div className="flex flex-1 items-center justify-center">
          <CalendarMonthPicker format="long">
            {(aria) => <Jump {...aria} />}
          </CalendarMonthPicker>
          <CalendarYearPicker visibleYears={YEARS_LISTED}>
            {(aria) => <Jump {...aria} />}
          </CalendarYearPicker>
        </div>
      ) : (
        <CalendarHeading className="flex-1 text-center text-body font-semibold text-ink first-letter:uppercase" />
      )}
      <AriaButton slot="next" className={navButton}>
        <Next aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
      </AriaButton>
    </div>
  );
}

function WeekDays() {
  return (
    <CalendarGridHeader>
      {(day) => (
        <CalendarHeaderCell className="pb-1 text-micro font-medium text-muted">
          {day}
        </CalendarHeaderCell>
      )}
    </CalendarGridHeader>
  );
}

const dayCell = recipe({
  extend: focusRing,
  base: "flex size-(--size-control-md) cursor-default items-center justify-center rounded-control text-meta tabular-nums outside-month:text-line-strong forced-color-adjust-none",
  variants: {
    isSelected: {
      false: "text-ink hover:bg-ink/6 pressed:bg-ink/10",
      true: "bg-primary font-medium text-surface invalid:bg-danger forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
    },
    isDisabled: {
      true: "text-line-strong hover:bg-transparent forced-colors:text-[GrayText]",
    },
    isToday: {
      true: "font-semibold underline decoration-2 underline-offset-4",
    },
  },
});

/* ISO in, ISO out — the same contract as `DatePicker`. Inside a picker none of these are
   passed and the calendar reads the picker's state from React Aria's context; only the
   props that ARE given are forwarded, so an `undefined` never shadows that context. */
function iso(value: string | null | undefined): CalendarDate | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  try {
    return parseDate(value);
  } catch {
    return null;
  }
}

function defined<T extends object>(props: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(props).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

export type CalendarProps = {
  /** The chosen day, as an ISO date — `"2026-10-30"`. */
  value?: string | null;
  onChange?: (next: string) => void;
  /** The earliest and latest day that can be chosen, as ISO dates. */
  min?: string;
  max?: string;
  /** A day that cannot be chosen — a holiday, a closed day. Receives the ISO date. */
  isUnavailable?: (date: string) => boolean;
  /**
   * The day it is for the business, as an ISO date: marked as today, and where the calendar
   * opens when nothing is chosen. Without it, the browser's own day — which is another one when
   * the company is in another zone, or past midnight somewhere else.
   */
  today?: string;
  "aria-label"?: string;
};

/** One month, to pick one day. */
export function Calendar({
  value,
  onChange,
  min,
  max,
  isUnavailable,
  today,
  ...rest
}: CalendarProps) {
  const inPicker = useContext(CalendarContext) != null;
  const props = defined({
    value: iso(value),
    onChange:
      onChange === undefined ? undefined : (next: AriaDateValue) => onChange(next.toString()),
    minValue: iso(min) ?? undefined,
    maxValue: iso(max) ?? undefined,
    isDateUnavailable:
      isUnavailable === undefined
        ? undefined
        : (date: AriaDateValue) => isUnavailable(date.toString()),
    // Loose, it opens on the business's today when nothing is chosen. Inside a picker the value
    // comes from React Aria's context, not from `value`: opening on today there would hide the
    // chosen day (the picker opens on it, and on `today` only when empty — its placeholder).
    defaultFocusedValue: inPicker || value ? undefined : (iso(today) ?? undefined),
  });
  return (
    <AriaLocale>
      <AriaCalendar {...rest} {...props} className="w-fit">
        <Header jump />
        <CalendarGrid className="border-separate border-spacing-0.5">
          <WeekDays />
          <CalendarGridBody>
            {(date) => (
              <CalendarCell
                date={date}
                className={(state) =>
                  dayCell({
                    ...state,
                    // React Aria's «today» is the browser's; the business's, when it is given.
                    isToday: today === undefined ? state.isToday : date.toString() === today,
                  })
                }
              />
            )}
          </CalendarGridBody>
        </CalendarGrid>
      </AriaCalendar>
    </AriaLocale>
  );
}

const rangeDay = recipe({
  extend: focusRing,
  base: "flex size-full items-center justify-center rounded-control forced-color-adjust-none",
  variants: {
    position: {
      none: "text-ink group-hover:bg-ink/6 group-pressed:bg-ink/10",
      middle: "text-ink group-hover:bg-primary/18",
      cap: "bg-primary font-medium text-surface group-invalid:bg-danger forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
    },
    isDisabled: {
      true: "text-line-strong forced-colors:text-[GrayText]",
    },
  },
});

export type RangeCalendarProps = {
  /** The chosen span, as ISO dates. */
  value?: { start: string; end: string } | null;
  onChange?: (next: { start: string; end: string }) => void;
  min?: string;
  max?: string;
  /** Two months side by side: what a range across a month boundary needs to be seen whole. */
  months?: 1 | 2;
  "aria-label"?: string;
};

/** One or two months, to pick a span: the first click opens it, the second closes it. */
export function RangeCalendar({
  months = 1,
  value,
  onChange,
  min,
  max,
  ...rest
}: RangeCalendarProps) {
  const start = iso(value?.start);
  const end = iso(value?.end);
  const props = defined({
    value: value === undefined ? undefined : start && end ? { start, end } : null,
    onChange:
      onChange === undefined
        ? undefined
        : (next: { start: AriaDateValue; end: AriaDateValue }) =>
            onChange({ start: next.start.toString(), end: next.end.toString() }),
    minValue: iso(min) ?? undefined,
    maxValue: iso(max) ?? undefined,
  });
  return (
    <AriaLocale>
      <AriaRangeCalendar {...rest} {...props} visibleDuration={{ months }} className="w-fit">
        <Header jump={months === 1} />
        <div className="flex gap-4">
          {Array.from({ length: months }, (_, index) => (
            <CalendarGrid
              key={index}
              offset={{ months: index }}
              className="border-separate border-spacing-y-0.5"
            >
              <WeekDays />
              <CalendarGridBody>
                {(date) => (
                  <CalendarCell
                    date={date}
                    className="group size-(--size-control-md) cursor-default text-meta tabular-nums outside-month:invisible selected:bg-primary/10 selection-start:rounded-s-control selection-end:rounded-e-control"
                  >
                    {({
                      formattedDate,
                      isSelected,
                      isSelectionStart,
                      isSelectionEnd,
                      isFocusVisible,
                      isDisabled,
                    }) => (
                      <span
                        className={rangeDay({
                          position:
                            isSelected && (isSelectionStart || isSelectionEnd)
                              ? "cap"
                              : isSelected
                                ? "middle"
                                : "none",
                          isDisabled,
                          isFocusVisible,
                        })}
                      >
                        {formattedDate}
                      </span>
                    )}
                  </CalendarCell>
                )}
              </CalendarGridBody>
            </CalendarGrid>
          ))}
        </div>
      </AriaRangeCalendar>
    </AriaLocale>
  );
}
