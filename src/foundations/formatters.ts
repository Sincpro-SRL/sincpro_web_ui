/* ==================================================================== *
 *  THE FORMATTERS OF A LANGUAGE — one for each way of writing, made once.
 *
 *  Context: an `Intl` formatter is dear to make and cheap to use: 10 to 25 µs against half a
 *  one. Each cell of a table made its own — a relative date, three —, so eighty rows with two
 *  dates and four figures made eight hundred of them to be drawn, all the same.
 *
 *  Nobody else makes one (`eslint.config.js`). Plain and without `"use client"`: a formatter is
 *  used on a server too.
 * ==================================================================== */

const made = new Map<string, unknown>();

function madeOnce<Formatter>(key: string, make: () => Formatter): Formatter {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as Formatter;
}

/** How `locale` writes a number with these options. */
export function numberFormat(
  locale: string,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  return madeOnce(
    `number ${locale} ${JSON.stringify(options)}`,
    () => new Intl.NumberFormat(locale, options),
  );
}

/** Which hours the machine keeps, in summer and in winter: two countries with the same time today
 *  may part in January. Its name says it too, and asking for it makes a formatter. */
function hoursOfHere(): string {
  const year = new Date().getFullYear();
  const offsetOf = (month: number) => new Date(year, month, 1).getTimezoneOffset();
  return `${offsetOf(0)}/${offsetOf(6)}`;
}

/**
 * How `locale` writes a moment with these options.
 *
 * One is made for the time zone the machine is in, so it is kept by it too: whoever lands in
 * another country with the screen open reads the hours of where they are.
 */
export function dateTimeFormat(
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return madeOnce(
    `date ${options?.timeZone ?? hoursOfHere()} ${locale} ${JSON.stringify(options)}`,
    () => new Intl.DateTimeFormat(locale, options),
  );
}

/** How `locale` says how far a moment is: «hace 5 minutos», «ayer». */
export function relativeTimeFormat(
  locale: string,
  options?: Intl.RelativeTimeFormatOptions,
): Intl.RelativeTimeFormat {
  return madeOnce(
    `relative ${locale} ${JSON.stringify(options)}`,
    () => new Intl.RelativeTimeFormat(locale, options),
  );
}

/** How `locale` joins a list: «cliente, número o estado». */
export function listFormat(
  locale: string,
  options?: Intl.ListFormatOptions,
): Intl.ListFormat {
  return madeOnce(
    `list ${locale} ${JSON.stringify(options)}`,
    () => new Intl.ListFormat(locale, options),
  );
}

/** How texts are compared in `locale`: accents beside their letter, «ñ» after «n». */
export function collator(locale: string, options?: Intl.CollatorOptions): Intl.Collator {
  return madeOnce(
    `text ${locale} ${JSON.stringify(options)}`,
    () => new Intl.Collator(locale, options),
  );
}

/** What parts thousands from decimals in `locale`: «,» in Bolivia, «.» in the United States. */
export function decimalMark(locale: string): string {
  const parts = numberFormat(locale).formatToParts(1.5);
  return parts.find((part) => part.type === "decimal")?.value ?? ".";
}

/** The mark `locale` writes between thousands: «.» in Spanish, «,» in English. */
export function groupMark(locale: string): string {
  const parts = numberFormat(locale).formatToParts(1_234_567);
  return parts.find((part) => part.type === "group")?.value ?? "";
}
