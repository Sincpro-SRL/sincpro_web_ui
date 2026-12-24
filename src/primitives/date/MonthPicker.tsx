"use client";

import { DateFormatter } from "@internationalized/date";
import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type FormMode, useFieldIds, useFormMode } from "@sincpro/web-ui/foundations/form";
import { focusRing, tv } from "@sincpro/web-ui/foundations/variants";
import {
  monthOf,
  type MonthRangeValue,
  partsOfMonth,
  pressMonth,
  quarterOf,
  withinMonths,
} from "@sincpro/web-ui/primitives/date/months";
import { controlTriggerStyles } from "@sincpro/web-ui/primitives/field/aria";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import {
  Button as AriaButton,
  Dialog,
  DialogTrigger,
  ListBox,
  ListBoxItem,
  useLocale,
} from "react-aria-components";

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
 *  The value is `YYYY-MM`, never a date; `daysOfMonths` gives the first and the last day to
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

type Shared = {
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** The first and the last month that can be chosen, `YYYY-MM`: a closed period stays out. */
  min?: string;
  max?: string;
  /** The month it is for the business, `YYYY-MM`: marked, and where an empty one opens. */
  today?: string;
  /** What an empty one says. By default the copy table's «Elegir el mes». */
  placeholder?: string;
  /** The name when it is NOT inside a `Field` — a report's bar, a cell. */
  "aria-label"?: string;
  /** Forces the mode. By default it inherits the form's: in read mode it draws the value. */
  mode?: FormMode;
};

const monthCell = tv({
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

const jump = tv({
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
  const now = today ?? new Date().toISOString().slice(0, 7);
  const [year, setYear] = useState(
    () => partsOfMonth(value?.end ?? within(now, min, max))?.year ?? new Date().getFullYear(),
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
  const months = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    value: monthOf(year, i + 1),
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
    <div data-ui="month-grid" className="w-72" onKeyDownCapture={turnYear}>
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
              aria-current={month.value === now ? "date" : undefined}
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
              {/* Heard with its year: walking the grid, «ene» after «dic» could be either. */}
              <span className="sr-only"> {year}</span>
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

/** The control's box, the same for one month and for a span. */
function MonthField({
  shown,
  control,
  children,
}: {
  shown: string | null;
  control: Shared;
  children: (close: () => void) => ReactNode;
}) {
  const copy = useUiCopy();
  const { id, labelledBy, describedBy, invalid } = useFieldIds(control);
  const own = useId();
  const [open, setOpen] = useState(false);
  if (useFormMode(control.mode) === "read") return <ReadValue value={shown ?? ""} />;
  const placeholder = control.placeholder ?? copy.calendar.chooseMonth;
  return (
    <AriaLocale>
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <AriaButton
          id={id}
          data-ui="control"
          /* Its name is the field's and what is chosen: «Período, octubre de 2026». */
          aria-labelledby={`${labelledBy ?? `${own}-name`} ${own}-value`}
          aria-describedby={describedBy}
          isDisabled={control.disabled}
          className={(state) => controlTriggerStyles({ ...state, isInvalid: invalid })}
        >
          {labelledBy !== undefined ? null : (
            <span id={`${own}-name`} className="sr-only">
              {control["aria-label"]}
            </span>
          )}
          <span
            id={`${own}-value`}
            className={`min-w-0 flex-1 truncate ${shown === null ? "text-muted" : ""}`}
          >
            {shown ?? placeholder}
          </span>
          <CalendarRange
            aria-hidden
            className="size-(--size-icon-md) shrink-0 text-muted"
            strokeWidth={2}
          />
        </AriaButton>
        <Popover placement="bottom start">
          <Dialog aria-label={placeholder} className="p-3 outline-0">
            {children(() => setOpen(false))}
          </Dialog>
        </Popover>
      </DialogTrigger>
    </AriaLocale>
  );
}

/** One month: an accounting period, a payroll. The value is `YYYY-MM`. */
export function MonthPicker({
  value,
  onChange,
  ...control
}: Shared & { value: string | null; onChange?: (next: string) => void }) {
  const words = useMonthWords();
  const known = partsOfMonth(value);
  const month = known === null ? null : monthOf(known.year, known.month);
  return (
    <MonthField control={control} shown={month === null ? null : words.long(month)}>
      {(close) => (
        <MonthGrid
          value={month === null ? null : { start: month, end: month }}
          min={control.min}
          max={control.max}
          today={control.today}
          onPress={(next) => {
            onChange?.(next);
            close();
          }}
        />
      )}
    </MonthField>
  );
}

/** A span of months: a quarter, a year to date, the months a report compares. Both ends are
 *  included. */
export function MonthRangePicker({
  value,
  onChange,
  ...control
}: Shared & {
  value: MonthRangeValue | null;
  onChange?: (next: MonthRangeValue) => void;
}) {
  const words = useMonthWords();
  return (
    <MonthField control={control} shown={value === null ? null : words.span(value)}>
      {(close) => (
        <SpanGrid value={value} onChange={onChange} close={close} control={control} />
      )}
    </MonthField>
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
      min={control.min}
      max={control.max}
      today={control.today}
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
