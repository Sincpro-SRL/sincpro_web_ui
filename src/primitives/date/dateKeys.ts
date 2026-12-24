"use client";

import {
  type CalendarDate,
  endOfMonth,
  getLocalTimeZone,
  startOfMonth,
  today as todayIn,
} from "@internationalized/date";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useShortcutGroup } from "@sincpro/web-ui/foundations/shortcut";
import { type FocusEvent, type KeyboardEvent, useRef } from "react";

/* ==================================================================== *
 *  A DATE IN ONE KEY — today, tomorrow, the last day of the month.
 *
 *  Context: most dates of an ERP are near today, and closing entries are the last day of a month.
 *  «+» and «-» move the day, and a letter says today, the first or the last of its month — the
 *  copy's, because «h» is «hoy» and nobody presses «t» for it. On an empty field, all of them
 *  start from today.
 *
 *  «-» is also how a date is typed, 24-12-2026: once a figure was typed it only separates, and
 *  moves the day again the next time the field is entered.
 * ==================================================================== */
export function useDateKeys({
  date,
  onChange,
  min,
  max,
  today,
  enabled,
}: {
  date: CalendarDate | null;
  onChange: (next: CalendarDate) => void;
  min: CalendarDate | null;
  max: CalendarDate | null;
  /** The day it is for the business; the browser's without it. */
  today?: CalendarDate | null;
  enabled: boolean;
}) {
  const copy = useUiCopy();
  const words = copy.shortcuts;
  const keys = copy.calendar.keys;
  const isTyping = useRef(false);
  useShortcutGroup(
    enabled
      ? {
          title: words.date,
          shortcuts: [
            { label: words.nextDay, keys: "+" },
            { label: words.previousDay, keys: "-" },
            { label: copy.calendar.today, keys: keys.today },
            { label: words.monthStart, keys: keys.monthStart },
            { label: words.monthEnd, keys: keys.monthEnd },
          ],
        }
      : undefined,
  );

  const dayOf = (key: string): CalendarDate | undefined => {
    const now = today ?? todayIn(getLocalTimeZone());
    if (key === "+") return date?.add({ days: 1 }) ?? now;
    if (key === "-")
      return isTyping.current ? undefined : (date?.subtract({ days: 1 }) ?? now);
    if (key === keys.today) return now;
    if (key === keys.monthStart) return startOfMonth(date ?? now);
    if (key === keys.monthEnd) return endOfMonth(date ?? now);
    return undefined;
  };

  if (!enabled) return {};
  return {
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) isTyping.current = false;
    },
    onKeyDownCapture: (event: KeyboardEvent<HTMLElement>) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^\d$/.test(event.key)) isTyping.current = true;
      const isSegment =
        event.target instanceof HTMLElement && event.target.role === "spinbutton";
      const next = isSegment ? dayOf(event.key.toLowerCase()) : undefined;
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      if (min !== null && next.compare(min) < 0) return;
      if (max !== null && next.compare(max) > 0) return;
      isTyping.current = false;
      onChange(next);
    },
  };
}
