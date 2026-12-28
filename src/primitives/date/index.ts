/* DATES AND TIMES — written by segments or picked on a calendar, in the order
   of the copy table's language. The value is an ISO string (`"2026-10-30"`, `"09:05"`,
   `"2026-10-30T09:05"`), what any backend sends. */
export {
  Calendar,
  type CalendarProps,
  RangeCalendar,
  type RangeCalendarProps,
} from "@sincpro/web-ui/primitives/date/Calendar";
export {
  DateField,
  DatePicker,
  DateRangePicker,
  type DateRangeValue,
} from "@sincpro/web-ui/primitives/date/DatePicker";
export { DateTimePicker, TimeField } from "@sincpro/web-ui/primitives/date/DateTime";
/* A month, or a span of them, when the day says nothing: an accounting period, a payroll. */
export {
  MonthPicker,
  type MonthPickerProps,
  MonthRangePicker,
  type MonthRangePickerProps,
} from "@sincpro/web-ui/primitives/date/MonthPicker";
export { daysOfMonths, type MonthRangeValue } from "@sincpro/web-ui/primitives/date/months";
