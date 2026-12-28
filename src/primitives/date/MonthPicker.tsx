"use client";

import { DateFormatter } from "@internationalized/date";
import { choiceOf, type Clearable } from "@sincpro/web-ui/foundations/clearable";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { focusRing, recipe } from "@sincpro/web-ui/foundations/variants";
import {
  monthIn,
  monthOf,
  type MonthRangeValue,
  partsOfMonth,
  pressMonth,
  quarterOf,
  withinMonths,
} from "@sincpro/web-ui/primitives/date/months";
import {
  type PopoverControl,
  PopoverField,
} from "@sincpro/web-ui/primitives/field/PopoverField";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { Button as AriaButton, ListBox, ListBoxItem, useLocale } from "react-aria-components";

/* ==================================================================== *
 *  MONTH PICKER — a month, or a span of months, when the day says nothing.
 *
 *      ┌─────────────────────────────┐
 *      │  ‹          2026          › │   ← the whole year, in a span
 *      │  T1   ene     feb     mar   │
 *      │  T2   abr     may     jun   │   ← a quarter, in one press
 *      │  T3   jul     ago     sep   │
 *      │  T4   oct     nov     dic   │
 *      └─────────────────────────────┘
 *
 *  Context: an accounting period, a payroll, a VAT return, a budget, the months a report
 *  compares: they are closed and read BY MONTH. A date picker there asks for a day nobody
 *  knows — the first, the last? — and each screen answered differently, so two reports of
 *  «October» did not add up to the same.
 *
 *  The value it gives is `YYYY-MM`, never a date —one it receives as a whole date is read as its
 *  month—; `daysOfMonths` gives the first and the last day to
 *  whoever queries by date.
 *
 *  ── Four rows because a year has four quarters ──────────────────────
 *
 *  A span is almost always a month, a quarter or a year. The grid is laid out so that a row IS
 *  a quarter: its name takes the three, the year takes the twelve, and any other span is two
 *  presses. The first press is already an answer — that month alone —, so closing halfway never
 *  leaves half a span.
 *
 *  The keyboard is a grid's: the arrows walk the months, a letter jumps to one («oct»), Re Pág
 *  and Av Pág change the year.
 * ==================================================================== */

type Shared = PopoverControl & {
  /** The first and the last month that can be chosen, `YYYY-MM`: a closed period stays out. */
  min?: string;
  max?: string;
  /** The month it is for the business, `YYYY-MM`: marked, and where an empty one opens. */
  today?: string;
};

const monthCell = recipe({
  extend: focusRing,
  base: "flex h-(--size-control-md) cursor-default items-center justify-center rounded-control border text-meta text-ink transition-colors duration-(--duration-instant) outline-0 select-none first-letter:uppercase forced-color-adjust-none",
  variants: {
    look: {
      out: "border-transparent hover:bg-ink/6",
      within: "border-transparent bg-primary/12",
      chosen:
        "border-transparent bg-primary font-medium text-surface forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
      now: "border-line-strong hover:bg-ink/6",
    },
    isDisabled: { true: "text-line-strong hover:bg-transparent" },
  },
});

const jump = recipe({
  extend: focusRing,
  base: "inline-flex h-(--size-control-md) min-w-(--size-control-md) items-center justify-center rounded-control px-1.5 text-meta text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink pressed:bg-ink/10",
  variants: { isDisabled: { true: "text-line-strong hover:bg-transparent" } },
});

function useMonthWords() {
  const { locale } = useUiCopy();
  const whole = new DateFormatter(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const short = new DateFormatter(locale, { month: "short", timeZone: "UTC" });
  const dateOf = (value: string) => new Date(`${value}-01T00:00:00Z`);
  return {
    /** «ene», without the dot some languages add: twelve dots in a grid are noise. */
    short: (value: string) => short.format(dateOf(value)).replace(/\.$/, ""),
    long: (value: string) => whole.format(dateOf(value)),
    span: ({ start, end }: MonthRangeValue) =>
      start === end
        ? whole.format(dateOf(start))
        : whole.formatRange(dateOf(start), dateOf(end)),
  };
}

function MonthGrid({
  value,
  min,
  max,
  today,
  onPress,
  onSpan,
}: {
  value: MonthRangeValue | null;
  min: string | undefined;
  max: string | undefined;
  today: string | undefined;
  onPress: (month: string) => void;
  /** A quarter or the whole year, only where a span is chosen. */
  onSpan?: (span: MonthRangeValue) => void;
}) {
  const copy = useUiCopy();
  const words = useMonthWords();
  const { direction } = useLocale();
  /* The month it is HERE: by the UTC clock, the last evening of a month is already the next. */
  const [clock] = useState(() => new Date());
  const now = today ?? monthOf(clock.getFullYear(), clock.getMonth() + 1);
  const [year, setYear] = useState(
    () => partsOfMonth(value?.end ?? within(now, min, max))?.year ?? clock.getFullYear(),
  );
  const [Previous, Next] =
    direction === "rtl" ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  const canGo = {
    back: min === undefined || monthOf(year - 1, 12) >= min,
    on: max === undefined || monthOf(year + 1, 1) <= max,
  };
  const reach = (span: MonthRangeValue) => withinMonths(span, min, max);
  const wholeYear = reach({ start: monthOf(year, 1), end: monthOf(year, 12) });
  /* Keyed by the number of the month and not by `YYYY-MM`: changing the year with the keyboard
     keeps the focus on the same month instead of dropping it with the row. */
  const months = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    value: monthOf(year, index + 1),
  }));
  const isIn = (month: string) =>
    value !== null && month >= value.start && month <= value.end;

  const turnYear = (event: KeyboardEvent) => {
    if (event.key === "PageUp" && canGo.back) setYear(year - 1);
    else if (event.key === "PageDown" && canGo.on) setYear(year + 1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div data-ui="month-grid" className="w-80 p-3" onKeyDownCapture={turnYear}>
      <div className="mb-2 flex items-center gap-1">
        <AriaButton
          aria-label={copy.calendar.previousYear}
          isDisabled={!canGo.back}
          onPress={() => setYear(year - 1)}
          className={(state) => jump(state)}
        >
          <Previous aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
        </AriaButton>
        <span className="flex flex-1 justify-center">
          {onSpan === undefined ? (
            <span
              aria-live="polite"
              className="text-body font-semibold text-ink tabular-nums"
            >
              {year}
            </span>
          ) : (
            <AriaButton
              aria-label={fillCopy(copy.calendar.wholeYear, { year: String(year) })}
              isDisabled={wholeYear === null}
              onPress={() => wholeYear !== null && onSpan(wholeYear)}
              className={(state) =>
                jump({ ...state, className: "text-body font-semibold text-ink tabular-nums" })
              }
            >
              {year}
            </AriaButton>
          )}
        </span>
        <AriaButton
          aria-label={copy.calendar.nextYear}
          isDisabled={!canGo.on}
          onPress={() => setYear(year + 1)}
          className={(state) => jump(state)}
        >
          <Next aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
        </AriaButton>
      </div>
      <div className="flex gap-2">
        {onSpan === undefined ? null : (
          <div className="grid grid-rows-4 gap-1 border-r border-line pr-2">
            {[1, 2, 3, 4].map((quarter) => {
              const span = reach(quarterOf(year, quarter));
              return (
                <AriaButton
                  key={quarter}
                  aria-label={fillCopy(copy.calendar.quarterOfYear, {
                    n: String(quarter),
                    year: String(year),
                  })}
                  isDisabled={span === null}
                  onPress={() => span !== null && onSpan(span)}
                  className={(state) => jump(state)}
                >
                  {fillCopy(copy.calendar.quarter, { n: String(quarter) })}
                </AriaButton>
              );
            })}
          </div>
        )}
        <ListBox
          aria-label={String(year)}
          layout="grid"
          items={months}
          selectionMode={onSpan === undefined ? "single" : "multiple"}
          selectedKeys={months.filter((one) => isIn(one.value)).map((one) => one.id)}
          onSelectionChange={(next) => {
            if (next === "all") return;
            /* What was pressed is what differs: a month already in the span too. */
            const pressed = months.filter((one) => next.has(one.id) !== isIn(one.value));
            if (pressed.length === 1) onPress(pressed[0]!.value);
            else if (onSpan === undefined && next.size === 1) {
              onPress(monthOf(year, Number([...next][0])));
            }
          }}
          /* Escape closes the picker; by default it would clear the months first. */
          escapeKeyBehavior="none"
          disabledKeys={months
            .filter(({ value: month }) => within(month, min, max) !== month)
            .map((one) => one.id)}
          autoFocus
          className="grid flex-1 grid-cols-3 grid-rows-4 gap-1 outline-0"
          dependencies={[year, value, now]}
        >
          {(month) => (
            <ListBoxItem
              id={month.id}
              textValue={words.short(month.value)}
              className={({ isDisabled, isFocusVisible }) =>
                monthCell({
                  isDisabled,
                  isFocusVisible,
                  look: !isIn(month.value)
                    ? month.value === now
                      ? "now"
                      : "out"
                    : month.value === value?.start || month.value === value?.end
                      ? "chosen"
                      : "within",
                })
              }
            >
              {words.short(month.value)}
              {/* Heard with its year: walking the grid, «ene» after «dic» could be either. And
                  the border of the current one, in words: an option takes no `aria-current`. */}
              <span className="sr-only">
                {" "}
                {year}
                {month.value === now ? `, ${copy.calendar.thisMonth}` : ""}
              </span>
            </ListBoxItem>
          )}
        </ListBox>
      </div>
    </div>
  );
}

function within(month: string, min: string | undefined, max: string | undefined): string {
  if (min !== undefined && month < min) return min;
  return max !== undefined && month > max ? max : month;
}

function limitsOf({ min, max, today }: Shared) {
  return {
    min: monthIn(min) ?? undefined,
    max: monthIn(max) ?? undefined,
    today: monthIn(today) ?? undefined,
  };
}

/** With `clearable`, a × empties it: `onChange(null)`. */
export type MonthPickerProps<MayBeEmpty extends boolean = false> = Shared & {
  value: string | null;
} & Clearable<string, MayBeEmpty>;

/** One month: an accounting period, a payroll. The value is `YYYY-MM`. */
export function MonthPicker<MayBeEmpty extends boolean = false>({
  value,
  onChange,
  clearable,
  ...control
}: MonthPickerProps<MayBeEmpty>) {
  const { choose, clear } = choiceOf<string>({ clearable, onChange });
  const copy = useUiCopy();
  const words = useMonthWords();
  const month = monthIn(value);
  return (
    <PopoverField
      control={control}
      onClear={clear}
      shown={month === null ? null : <span className="truncate">{words.long(month)}</span>}
      text={month === null ? "" : words.long(month)}
      placeholder={control.placeholder ?? copy.calendar.chooseMonth}
      icon={CalendarRange}
    >
      {(close) => (
        <MonthGrid
          value={month === null ? null : { start: month, end: month }}
          {...limitsOf(control)}
          onPress={(next) => {
            choose?.(next);
            close();
          }}
        />
      )}
    </PopoverField>
  );
}

/** With `clearable`, a × empties it: `onChange(null)`. */
export type MonthRangePickerProps<MayBeEmpty extends boolean = false> = Shared & {
  value: MonthRangeValue | null;
} & Clearable<MonthRangeValue, MayBeEmpty>;

/** A span of months: a quarter, a year to date, the months a report compares. Both ends are
 *  included. */
export function MonthRangePicker<MayBeEmpty extends boolean = false>({
  value: given,
  onChange,
  clearable,
  ...control
}: MonthRangePickerProps<MayBeEmpty>) {
  const { choose, clear } = choiceOf<MonthRangeValue>({ clearable, onChange });
  const copy = useUiCopy();
  const words = useMonthWords();
  const [start, end] = [monthIn(given?.start), monthIn(given?.end)];
  const value = start === null || end === null ? null : { start, end };
  return (
    <PopoverField
      control={control}
      onClear={clear}
      shown={value === null ? null : <span className="truncate">{words.span(value)}</span>}
      text={value === null ? "" : words.span(value)}
      placeholder={control.placeholder ?? copy.calendar.chooseMonth}
      icon={CalendarRange}
    >
      {(close) => (
        <SpanGrid value={value} onChange={choose} close={close} control={control} />
      )}
    </PopoverField>
  );
}

/* Mounted with the popover: closing it halfway forgets the first press, so the next time it
   opens a press starts a span instead of finishing the old one. */
function SpanGrid({
  value,
  onChange,
  close,
  control,
}: {
  value: MonthRangeValue | null;
  onChange: ((next: MonthRangeValue) => void) | undefined;
  close: () => void;
  control: Shared;
}) {
  const [anchor, setAnchor] = useState<string | null>(null);
  return (
    <MonthGrid
      value={value}
      {...limitsOf(control)}
      onPress={(month) => {
        const next = pressMonth(anchor, month);
        setAnchor(next.anchor);
        onChange?.(next.value);
        if (next.anchor === null) close();
      }}
      onSpan={(span) => {
        onChange?.(span);
        close();
      }}
    />
  );
}
