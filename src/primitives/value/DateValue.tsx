"use client";

import { useNow } from "@sincpro/web-ui/foundations/clock";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  formatDateTime,
  formatDay,
  formatRelative,
} from "@sincpro/web-ui/primitives/value/format";

/* ==================================================================== *
 *  WHEN — a date says two things and they can't both be said together.
 *
 *      «2 min ago»             how recent it is. Understood without thinking.
 *      «14/09/2026 06:21»      which one it is. It gets compared, copied, cited.
 *
 *  The first is the one that helps in a list —what is being asked is «is this
 *  from now?»— and the second the one that helps when something has to be done
 *  with the datum. Writing both spends twice the width to answer a single
 *  question, so the relative one is drawn and the exact one goes in the `title`:
 *  a hover away, taking up nothing.
 *
 *  ── Why there is no «4 months ago» ──────────────────────────────────
 *
 *  Past the week, the relative stops informing: «4 months ago» doesn't let you
 *  order two things or remember which one it was. From there on the date is
 *  drawn, which is what at that distance is really being asked.
 * ==================================================================== */

/** A day written as `YYYY-MM-DD` (what a date field stores) is that day HERE. `new Date()`
 *  reads it as midnight in UTC, and west of Greenwich that is the evening before: a due date
 *  of the 15th was drawn as the 14th in La Paz. Anything else goes through `Date` as is. */
function toDate(when: string | number): Date {
  const day = typeof when === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(when) : null;
  if (day === null) return new Date(when);
  return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
}

/** When something happened, said both ways: how long ago, and the exact moment on hover. */
export function DateValue({
  when,
  format = "relative",
  /** So it can be tested: without this, a story with «hace 2 min» changes its
   *  text every minute and no snapshot works as a reference. */
  now,
}: {
  when: Date | string | number;
  /** `relative` for lists and logs; `exact` when the datum gets compared or
   *  copied; `date` when the time of day means nothing. */
  format?: "relative" | "exact" | "date";
  now?: Date;
}) {
  const copy = useUiCopy();
  const date = when instanceof Date ? when : toDate(when);

  if (Number.isNaN(date.getTime())) {
    return (
      <span className="text-meta text-muted italic" title={copy.time.invalid}>
        {copy.time.noDate}
      </span>
    );
  }

  const exact = formatDateTime(date, copy.locale);
  return (
    <time
      dateTime={date.toISOString()}
      title={exact}
      className="text-meta whitespace-nowrap tabular-nums text-muted"
    >
      {format === "exact" ? (
        exact
      ) : format === "date" ? (
        formatDay(date, copy.locale)
      ) : now === undefined ? (
        <TimeAgo date={date} />
      ) : (
        formatRelative(date, now, copy)
      )}
    </time>
  );
}

/** How long ago, against the moment it is drawn at — and drawn again every minute: what is around
 *  it is drawn when it says something else, and the time that passes is in nobody's record. */
function TimeAgo({ date }: { date: Date }) {
  const copy = useUiCopy();
  useNow(60_000);
  return formatRelative(date, undefined, copy);
}
