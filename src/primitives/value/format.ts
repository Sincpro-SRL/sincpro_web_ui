import {
  dateTimeFormat,
  numberFormat,
  relativeTimeFormat,
} from "@sincpro/web-ui/foundations/formatters";
import {
  currentCopy,
  currentCopyLocale,
  type UiCopy,
} from "@sincpro/web-ui/foundations/uiCopy";

/**
 * THE FORMATTERS a value is written with — a number (`Numeric`, `Cell`) and a date
 * (`DateValue`) — in the installed locale unless one is passed.
 *
 * Context: they lived beside their components, which carry `"use client"`, and a React
 * Server Components bundler turns every export of a client module into a client reference:
 * `formatCount(1234)` called on the server returned a reference, not «1,234». Here, without
 * the directive, they are functions anywhere. On the server they read the server's installed
 * words (`installCopy`, called in the module of the root layout) — or the locale passed.
 */

/* ── Numbers ─────────────────────────────────────────────────────────── */

const INTEGER: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
const DECIMAL: Intl.NumberFormatOptions = { maximumFractionDigits: 2 };
/** Four decimals and not two for distances — they live near zero
 *  (`0.0696`, `0.0149`) and with two they turn into `0.07` and `0.01`, which is
 *  losing exactly the part that tells one column from another. */
const DISTANCE: Intl.NumberFormatOptions = {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
};

export const formatCount = (value: number, locale = currentCopyLocale()) =>
  numberFormat(locale, INTEGER).format(value);
export const formatNumber = (value: number, locale = currentCopyLocale()) =>
  numberFormat(locale, DECIMAL).format(value);
export const formatDistance = (value: number, locale = currentCopyLocale()) =>
  numberFormat(locale, DISTANCE).format(value);

/**
 * A number written with any `Intl.NumberFormatOptions` — a currency, a percentage, fixed decimals —
 * in the session locale. The same options `NumberInput` takes, so a value reads the same in its
 * form and in the cell or the figure that shows it elsewhere.
 *
 * A decimal may come as its text (`"1299.50"`, what a backend sends for money): `Intl` writes it as
 * it is, every digit, never through a float.
 */
export const formatWith = (
  value: number | string,
  options: Intl.NumberFormatOptions,
  locale = currentCopyLocale(),
) =>
  numberFormat(locale, options).format(
    typeof value === "number" ? value : (value as Intl.StringNumericLiteral),
  );

/* ── Dates — see `DateValue.tsx` for why the relative stops at a week ── */

const DAY_ALONE: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
};
const TIME_ALONE: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
};

/** The day alone, in digits and in the locale's order. Not public. */
export function formatDay(when: Date, locale: string): string {
  return dateTimeFormat(locale, DAY_ALONE).format(when);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The steps, from finest to coarsest. The first one that fits, wins. */
const STEPS: readonly [ms: number, unit: Intl.RelativeTimeFormatUnit][] = [
  [MINUTE, "minute"],
  [HOUR, "hour"],
  [DAY, "day"],
];

/** Context: `copy` defaults to the installed words — what a caller outside a component has;
 *  a component passes its branch's (read with `useUiCopy`), so a provider reaches the
 *  sentence. */
export function formatRelative(
  when: Date,
  now: Date = new Date(),
  copy: UiCopy = currentCopy(),
): string {
  const locale = copy.locale;
  const delta = when.getTime() - now.getTime();
  const abs = Math.abs(delta);

  if (abs < MINUTE) return copy.time.justNow;
  if (abs > 7 * DAY) return formatDay(when, locale);

  const step =
    STEPS.find(([milliseconds]) => abs < milliseconds * 60) ?? STEPS[STEPS.length - 1]!;
  const [length, unit] = step;
  return relativeTimeFormat(locale, { numeric: "auto" }).format(
    Math.round(delta / length),
    unit,
  );
}

export function formatDateTime(when: Date, locale: string = currentCopyLocale()): string {
  return `${formatDay(when, locale)} ${dateTimeFormat(locale, TIME_ALONE).format(when)}`;
}
