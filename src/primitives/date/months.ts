/* The arithmetic of a month written `YYYY-MM`: plain, so a server and a test read it too. */

/** A span of months, both included: `{ start: "2026-01", end: "2026-06" }`. */
export type MonthRangeValue = { start: string; end: string };

const pad = (value: number) => String(value).padStart(2, "0");

/** `monthOf(2026, 3)` is `"2026-03"`. */
export function monthOf(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${pad(month)}`;
}

/** The year and the month of `YYYY-MM` — of a whole date too —; `null` when it is neither. */
export function partsOfMonth(
  value: string | null | undefined,
): { year: number; month: number } | null {
  const found = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value ?? "");
  if (found === null) return null;
  const month = Number(found[2]);
  return month < 1 || month > 12 ? null : { year: Number(found[1]), month };
}

/** The month of a value, `YYYY-MM`: of a whole date too, as a backend keeps a period
 *  («2026-10-01»). `null` when it is neither. */
export function monthIn(value: string | null | undefined): string | null {
  const parts = partsOfMonth(value);
  return parts === null ? null : monthOf(parts.year, parts.month);
}

/** The first and the last DAY of a span of months, as a query over dates asks for them. */
export function daysOfMonths({ start, end }: MonthRangeValue): {
  start: string;
  end: string;
} {
  const last = partsOfMonth(end);
  const days = last === null ? 28 : new Date(Date.UTC(last.year, last.month, 0)).getUTCDate();
  return {
    start: `${monthIn(start) ?? start}-01`,
    end: `${monthIn(end) ?? end}-${pad(days)}`,
  };
}

/** The three months of a quarter, 1 to 4. */
export function quarterOf(year: number, quarter: number): MonthRangeValue {
  return { start: monthOf(year, quarter * 3 - 2), end: monthOf(year, quarter * 3) };
}

/**
 * What pressing a month leaves. The first press is that month alone — a whole answer already —,
 * and the next one takes the span up to there, whichever comes first; the third starts again.
 */
export function pressMonth(
  anchor: string | null,
  month: string,
): { value: MonthRangeValue; anchor: string | null } {
  if (anchor === null) return { value: { start: month, end: month }, anchor: month };
  return {
    value: anchor < month ? { start: anchor, end: month } : { start: month, end: anchor },
    anchor: null,
  };
}

/** A span within what can be chosen; `null` when nothing of it can. */
export function withinMonths(
  value: MonthRangeValue,
  min: string | undefined,
  max: string | undefined,
): MonthRangeValue | null {
  const start = min !== undefined && value.start < min ? min : value.start;
  const end = max !== undefined && value.end > max ? max : value.end;
  return start > end ? null : { start, end };
}
