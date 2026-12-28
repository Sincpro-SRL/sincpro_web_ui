"use client";

import { type CalendarDate, DateFormatter, parseDate } from "@internationalized/date";
import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type ControlProps, useControl } from "@sincpro/web-ui/foundations/form";
import { Calendar, RangeCalendar } from "@sincpro/web-ui/primitives/date/Calendar";
import {
  Segments,
  SegmentsBox,
  SegmentsWithCalendar,
} from "@sincpro/web-ui/primitives/date/dateControl";
import { useDateKeys } from "@sincpro/web-ui/primitives/date/dateKeys";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import {
  DateField as AriaDateField,
  DatePicker as AriaDatePicker,
  DateRangePicker as AriaDateRangePicker,
} from "react-aria-components";

/**
 * Dates as an ERP stores them — ISO strings, `"2026-10-30"` — typed segment by segment or
 * picked on a calendar.
 *
 * Context: the value is a string and not React Aria's `CalendarDate` because that is what
 * every backend sends and every other control of the system takes. The conversion happens
 * here, once, instead of at each of the hundred places an app reads a date.
 *
 * The field is SEGMENTED, not a free text box: the person types the day, the month and the
 * year in the order of their locale (day/month/year in `es-BO`), the arrows step each one,
 * and an impossible date cannot be written. That order comes from the copy table, never
 * from the browser — see `AriaLocale`.
 */

function parse(iso: string | null | undefined): CalendarDate | null {
  if (iso === null || iso === undefined || iso === "") return null;
  try {
    return parseDate(iso);
  } catch {
    return null;
  }
}

function useReadDate(): (iso: string | null) => string {
  const copy = useUiCopy();
  /* `toDate("UTC")` is midnight in UTC, so the formatter has to read it in UTC too: in the
     zone of the machine, anywhere west of Greenwich, the 30th was drawn as the 29th. */
  const format = new DateFormatter(copy.locale, { dateStyle: "medium", timeZone: "UTC" });
  return (iso) => {
    const date = parse(iso);
    return date === null ? "" : format.format(date.toDate("UTC"));
  };
}

type DateProps = ControlProps & {
  /** The earliest and latest day that can be chosen, as ISO dates. */
  min?: string;
  max?: string;
};

/** A date typed by segments, without a calendar: for a form where dates are known by heart
 *  (a birth date, a contract date). */
export function DateField({
  value,
  onChange,
  min,
  max,
  ...control
}: DateProps & { value: string | null; onChange?: (next: string | null) => void }) {
  const { isRead, controlProps, describedBy, disabled } = useControl(control);
  const read = useReadDate();
  const keys = useDateKeys({
    date: parse(value),
    onChange: (next) => onChange?.(next.toString()),
    min: parse(min),
    max: parse(max),
    enabled: !isRead && !disabled,
  });
  if (isRead) return <ReadValue value={read(value)} />;
  return (
    <AriaLocale>
      <AriaDateField
        {...controlProps}
        aria-describedby={describedBy}
        className="w-full"
        value={parse(value)}
        onChange={(next) => onChange?.(next === null ? null : next.toString())}
        minValue={parse(min) ?? undefined}
        maxValue={parse(max) ?? undefined}
      >
        <SegmentsBox {...keys} />
      </AriaDateField>
    </AriaLocale>
  );
}

/** A date typed by segments, or picked on a calendar from the button. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  today,
  ...control
}: DateProps & {
  value: string | null;
  onChange?: (next: string | null) => void;
  /** The day it is for the business, as an ISO date — what its calendar marks as today
   *  (`Calendar today`). Without it, the browser's. */
  today?: string;
}) {
  const { isRead, controlProps, describedBy, disabled } = useControl(control);
  const read = useReadDate();
  const keys = useDateKeys({
    date: parse(value),
    onChange: (next) => onChange?.(next.toString()),
    min: parse(min),
    max: parse(max),
    today: parse(today),
    enabled: !isRead && !disabled,
  });
  if (isRead) return <ReadValue value={read(value)} />;
  return (
    <AriaLocale>
      <AriaDatePicker
        {...controlProps}
        aria-describedby={describedBy}
        className="w-full"
        value={parse(value)}
        onChange={(next) => onChange?.(next === null ? null : next.toString())}
        minValue={parse(min) ?? undefined}
        maxValue={parse(max) ?? undefined}
        // Empty, the calendar opens on the business's today; with a value, on the value.
        placeholderValue={today === undefined ? undefined : (parse(today) ?? undefined)}
      >
        <SegmentsWithCalendar {...keys} calendar={<Calendar today={today} />} />
      </AriaDatePicker>
    </AriaLocale>
  );
}

export type DateRangeValue = { start: string; end: string };

/** A span of days — a period of a report, the validity of a contract — typed or picked on
 *  two months at once. */
export function DateRangePicker({
  value,
  onChange,
  min,
  max,
  ...control
}: DateProps & {
  value: DateRangeValue | null;
  onChange?: (next: DateRangeValue | null) => void;
}) {
  const { isRead, controlProps, describedBy } = useControl(control);
  const read = useReadDate();
  if (isRead) {
    return (
      <ReadValue value={value === null ? "" : `${read(value.start)} – ${read(value.end)}`} />
    );
  }
  const start = parse(value?.start);
  const end = parse(value?.end);
  return (
    <AriaLocale>
      <AriaDateRangePicker
        {...controlProps}
        aria-describedby={describedBy}
        className="w-full"
        value={start === null || end === null ? null : { start, end }}
        onChange={(next) =>
          onChange?.(
            next === null ? null : { start: next.start.toString(), end: next.end.toString() },
          )
        }
        minValue={parse(min) ?? undefined}
        maxValue={parse(max) ?? undefined}
      >
        <SegmentsWithCalendar
          segments={
            <>
              <Segments slot="start" />
              <span aria-hidden className="text-muted">
                –
              </span>
              <Segments slot="end" />
            </>
          }
          calendar={<RangeCalendar months={2} />}
        />
      </AriaDateRangePicker>
    </AriaLocale>
  );
}
