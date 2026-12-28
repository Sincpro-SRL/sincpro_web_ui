"use client";

import type { SearchCriteria } from "@sincpro/web-ui/components/search/criteria";
import { useEffect, useState } from "react";

/** A search that can be set again: a filter, with the words it reads with. */
export type RecentSearch = Extract<SearchCriteria, { kind: "filter" }>;

/** How many searches the bar remembers. Five is what fits above the fields without pushing them
 *  out of sight, and past five a «recent» is a history nobody reads. */
const RECENT_MAX = 5;

/** A search remembered in the browser, read back only if it still has the shape of one. */
function recentFromStorage(raw: string | null): RecentSearch[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (one): one is RecentSearch =>
        typeof one === "object" &&
        one !== null &&
        (one as { kind?: unknown }).kind === "filter" &&
        typeof (one as { id?: unknown }).id === "string" &&
        typeof (one as { label?: unknown }).label === "string",
    )
    .slice(0, RECENT_MAX);
}

/**
 * WHAT WAS SEARCHED LATELY. Only with a `key`, and only in this browser: a list's recent searches
 * are the person's habit on this screen, not data of the application. Read after mounting — the
 * server has no storage — and every read and write survives a private window that refuses it.
 */
export function useRecentSearches(key: string | undefined): {
  recent: readonly RecentSearch[];
  remember: (one: SearchCriteria) => void;
} {
  const [recent, setRecent] = useState<readonly RecentSearch[]>([]);
  const store = key === undefined ? undefined : `sincpro-web-ui:search-recent:${key}`;
  useEffect(() => {
    if (store === undefined) return;
    try {
      setRecent(recentFromStorage(window.localStorage.getItem(store)));
    } catch {
      /* No storage, or something that is not ours under the name: nothing remembered. */
    }
  }, [store]);

  function remember(one: SearchCriteria) {
    if (store === undefined || one.kind !== "filter") return;
    setRecent((before) => {
      const next = [one, ...before.filter((each) => each.label !== one.label)].slice(
        0,
        RECENT_MAX,
      );
      try {
        window.localStorage.setItem(store, JSON.stringify(next));
      } catch {
        /* Remembered for this visit only. */
      }
      return next;
    });
  }
  return { recent, remember };
}
