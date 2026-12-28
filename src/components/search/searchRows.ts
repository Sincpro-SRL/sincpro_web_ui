import {
  choiceValues,
  fieldKey,
  type QueryField,
  type QuerySuggestion,
} from "@sincpro/web-ui/components/search/query";
import type { RecentSearch } from "@sincpro/web-ui/components/search/useRecentSearches";
import type { RecordsFound } from "@sincpro/web-ui/components/search/useRecordsFound";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";

/**
 * A row of the dropdown: what `suggest` offers, the values a row unfolded into, and the rows
 * that are not a question — a status while records are searched, «Buscar más…», the way into
 * the builder.
 */
export type SearchRow =
  | {
      kind: "suggestion";
      id: string;
      suggestion: QuerySuggestion;
      child?: true;
      query?: string;
    }
  | { kind: "status"; id: string; text: string; child?: true }
  | { kind: "more"; id: string; field: QueryField; text: string; child?: true }
  | { kind: "advanced"; id: string }
  /* What the empty bar offers: a title over a block, and a search done lately. */
  | { kind: "heading"; id: string; text: string }
  | { kind: "recent"; id: string; criteria: RecentSearch };

/** A row the keyboard and the pointer stop on — every one but a status. */
export function isSelectable(row: SearchRow): boolean {
  return row.kind !== "status" && row.kind !== "heading";
}

/** What opens into values: a relation's records, an enum's words. */
export type Unfoldable = Extract<QuerySuggestion, { kind: "unfold" | "condition" }>;

/** A suggestion that opens what is under it with → (or its ▸). */
export function isUnfoldable(suggestion: QuerySuggestion): suggestion is Unfoldable {
  return (
    suggestion.kind === "unfold" ||
    (suggestion.kind === "condition" && suggestion.unfolds === true)
  );
}

/** Whose records are listed, and for what: the relation chosen with `#` (its records ARE
 *  the value step), or the relation row unfolded (`under`). */
export type RecordsListed = { field: QueryField; text: string; under?: string };

/** The records of the relation being searched, as rows: each one a value, then what the
 *  search says when there is nothing to list, then «Buscar más…». */
function recordRows(
  { field, text, under }: RecordsListed,
  { status, options }: RecordsFound,
  canBrowse: boolean,
  copy: UiCopy,
): SearchRow[] {
  const which = fieldKey(field);
  const nested = under === undefined ? {} : { child: true as const };
  const rows = options.map((option): SearchRow => {
    const id = `r:${which}:${option.id}`;
    return {
      kind: "suggestion",
      id,
      suggestion: {
        kind: "value",
        id,
        label: option.name,
        hint: option.meta ?? "",
        field,
        option,
        under,
      },
      ...nested,
      query: text,
    };
  });
  const said = {
    loading: copy.search.searchingRecords,
    failed: copy.search.recordsFailed,
    ready: rows.length === 0 ? copy.search.noRecords : undefined,
  }[status];
  if (said !== undefined)
    rows.push({ kind: "status", id: `s:${which}`, text: said, ...nested });
  if (canBrowse) rows.push({ kind: "more", id: `m:${which}`, field, text, ...nested });
  return rows;
}

/** The values of an enum that match what was typed, under its row. */
function choiceRows(row: Unfoldable, text: string): SearchRow[] {
  return choiceValues(row.field, text).map((option): SearchRow => {
    const id = `v:${fieldKey(row.field)}:${option.id}`;
    return {
      kind: "suggestion",
      id,
      suggestion: {
        kind: "value",
        id,
        label: option.name,
        hint: "",
        field: row.field,
        option,
        under: row.id,
      },
      child: true,
      query: text,
    };
  });
}

/**
 * Everything the dropdown offers, in order.
 *
 * THE EMPTY BAR OFFERS TOO. Focused with nothing typed, it said nothing until a letter was
 * pressed — and a person who does not know what can be searched does not know what to
 * type. Now it shows what was searched lately (`recent`) and the fields it can search by: the
 * second search of the day is one Enter, and the first one starts by reading.
 */
export function rowsOffered({
  suggestions,
  recent,
  unfolded,
  typed,
  listed,
  found,
  canBrowse,
  copy,
}: {
  suggestions: readonly QuerySuggestion[];
  /** What was searched lately and is not set; `undefined` once somebody has started. */
  recent: readonly RecentSearch[] | undefined;
  unfolded: Unfoldable | undefined;
  /** The value typed, without its field nor its comparison. */
  typed: string;
  listed: RecordsListed | undefined;
  found: RecordsFound;
  canBrowse: boolean;
  copy: UiCopy;
}): SearchRow[] {
  const rows: SearchRow[] = [];
  if (recent !== undefined && recent.length > 0) {
    rows.push({ kind: "heading", id: "h:recent", text: copy.search.recent });
    for (const one of recent)
      rows.push({ kind: "recent", id: `rc:${one.label}`, criteria: one });
  }
  if (recent !== undefined && suggestions.length > 0)
    rows.push({ kind: "heading", id: "h:by", text: copy.search.searchBy });
  for (const one of suggestions) {
    rows.push({ kind: "suggestion", id: one.id, suggestion: one });
    if (unfolded === undefined || one.id !== unfolded.id) continue;
    const text = unfolded.kind === "unfold" ? unfolded.text : typed;
    rows.push(
      ...(unfolded.field.relation === undefined
        ? choiceRows(unfolded, text)
        : recordRows({ field: unfolded.field, text, under: one.id }, found, canBrowse, copy)),
    );
  }
  if (listed !== undefined && listed.under === undefined)
    rows.push(...recordRows(listed, found, canBrowse, copy));
  return rows;
}
