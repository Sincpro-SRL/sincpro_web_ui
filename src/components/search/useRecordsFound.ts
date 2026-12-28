"use client";

import type { RecordOption } from "@sincpro/web-ui/components/search/criteria";
import { fieldKey, type QueryField } from "@sincpro/web-ui/components/search/query";
import type { SearchRecords } from "@sincpro/web-ui/components/search/records";
import { useEffect, useState } from "react";

/** How long the bar waits for the typing to stop before searching records: every key would
 *  be a request, and the answer to «a», «an», «and» is thrown away anyway. */
const RECORDS_DELAY = 200;

/** Whose records are searched, and for what. */
export type RecordsAsked = { field: QueryField; text: string };

/** The records found for a relation: for which search (`key`) and of which field. */
type Found = RecordsFound & { key: string; field: string };

export type RecordsFound = {
  status: "loading" | "ready" | "failed";
  options: readonly RecordOption[];
};

/**
 * The records are ASKED, never filtered here: the application searches thousands where the
 * bar would hold ten. A newer question cancels the one on its way (`signal`), and the
 * records already shown stay while the next ones come — a list that empties on every key
 * jumps under the hand.
 */
export function useRecordsFound(
  asked: RecordsAsked | undefined,
  searchRecords: SearchRecords | undefined,
): RecordsFound {
  const [found, setFound] = useState<Found | null>(null);
  const field = asked === undefined ? "" : fieldKey(asked.field);
  const key = asked === undefined ? "" : `${field}\u0000${asked.text}`;
  useEffect(() => {
    const relation = asked?.field.relation;
    if (asked === undefined || searchRecords === undefined || relation === undefined) return;
    const controller = new AbortController();
    const answer = (status: Found["status"], options: readonly RecordOption[]) => {
      if (!controller.signal.aborted) setFound({ key, field, status, options });
    };
    setFound((before) => ({
      key,
      field,
      status: "loading",
      options: before?.field === field ? before.options : [],
    }));
    const timer = window.setTimeout(() => {
      searchRecords({
        relation: relation.relation,
        path: [relation.name],
        text: asked.text,
        signal: controller.signal,
      }).then(
        (options) => answer("ready", [...options]),
        () => answer("failed", []),
      );
    }, RECORDS_DELAY);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // Asked again only when WHAT is searched changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (found === null || found.field !== field) return { status: "loading", options: [] };
  return { status: found.key === key ? found.status : "loading", options: found.options };
}
