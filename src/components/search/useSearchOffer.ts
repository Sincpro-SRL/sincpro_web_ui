"use client";

import { fold } from "@sincpro/web-ui/components/search/fold";
import {
  type QueryDraft,
  type QueryField,
  type QuerySuggestion,
  readTyped,
  suggest,
} from "@sincpro/web-ui/components/search/query";
import type { SearchRecords } from "@sincpro/web-ui/components/search/records";
import {
  isSelectable,
  isUnfoldable,
  type RecordsListed,
  rowsOffered,
  type Unfoldable,
} from "@sincpro/web-ui/components/search/searchRows";
import type { RecentSearch } from "@sincpro/web-ui/components/search/useRecentSearches";
import { useRecordsFound } from "@sincpro/web-ui/components/search/useRecordsFound";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useEffect, useState } from "react";

type FieldSuggestion = Extract<QuerySuggestion, { kind: "field" }>;

/** Whose records are searched, and for what: the relation chosen with `#` (its records ARE
 *  the value step), or the relation row unfolded. */
function recordsListed(
  { field, op: operator, text }: QueryDraft,
  unfolded: Unfoldable | undefined,
  typed: string,
): RecordsListed | undefined {
  if (field?.relation !== undefined && operator !== undefined)
    return { field, text: text.trim() };
  if (unfolded?.field.relation === undefined) return undefined;
  return {
    field: unfolded.field,
    text: unfolded.kind === "unfold" ? unfolded.text : typed,
    under: unfolded.id,
  };
}

/** THE COMPLETION, in grey after the caret: «cli» shows «ente» and Tab takes «cliente» as
 *  the field. Only for a name being written —no operator, no value shape— and only when a
 *  field's name STARTS with it: completing from the middle of a word is guessing. */
function completionOf(
  name: string,
  suggestions: readonly QuerySuggestion[],
): FieldSuggestion | undefined {
  if (!/^[\p{L}\p{N}_][\p{L}\p{N}_ ]*$/u.test(name)) return undefined;
  return suggestions.find(
    (one): one is FieldSuggestion =>
      one.kind === "field" &&
      one.label.length > name.length &&
      fold(one.label).startsWith(fold(name)),
  );
}

/**
 * WHAT THE BAR OFFERS for the question being written: its rows, which one is marked, which one
 * is unfolded into its values, and the field's name a Tab would complete.
 *
 * It knows nothing of what is already set nor of what choosing does: that is the bar's.
 */
export function useSearchOffer({
  draft,
  fields,
  recent,
  isFocused,
  hasLiteral,
  hasBuilder,
  searchRecords,
  canBrowse,
}: {
  draft: QueryDraft;
  fields: readonly QueryField[];
  /** What the empty bar offers again; `undefined` when it is not offering. */
  recent: readonly RecentSearch[] | undefined;
  isFocused: boolean;
  hasLiteral: boolean;
  hasBuilder: boolean;
  searchRecords: SearchRecords | undefined;
  canBrowse: boolean;
}) {
  const copy = useUiCopy();
  /** Which of the offered is marked, by its id: `null` is the first, which is the one Enter
   *  takes without going down even once. By id and not by place, because records arriving
   *  under an unfolded row push the rows below them down. */
  const [activeId, setActiveId] = useState<string | null>(null);
  /** The row unfolded into its values — a relation's records, an enum's values. One at a time:
   *  two lists open are two places to look for the same thing. */
  const [unfoldedId, setUnfoldedId] = useState<string | null>(null);

  const { field, op: operator, text } = draft;
  const hasRecords = searchRecords !== undefined;
  const suggestions = suggest(draft, fields, { literal: hasLiteral, records: hasRecords });
  /* What was typed, already read: needed here to know whether an
     ATTRIBUTE is being chosen —what starts with `#`— and to draw chips instead of rows. */
  const asked = readTyped(text);
  /* CHIPS are chosen when what is chosen is an attribute or a comparison, and
     rows when what is chosen is a whole question. */
  const asTags = asked.attribute === true || (field !== undefined && operator === undefined);
  /* The unfolded row, while it is still offered: typing more keeps it open —«andr», «andres»
     narrow the same records— and a row that left the list takes its values with it. */
  const unfolded = suggestions.filter(isUnfoldable).find((one) => one.id === unfoldedId);
  const listed = hasRecords ? recordsListed(draft, unfolded, asked.value) : undefined;
  const found = useRecordsFound(listed, searchRecords);
  const rows = rowsOffered({
    suggestions,
    recent,
    unfolded,
    typed: asked.value,
    listed,
    found,
    canBrowse,
    copy,
  });

  /* It opens when there is something to offer AND somebody has started: typing, or
     choosing a field, which is already having started. */
  const isOpen =
    isFocused &&
    rows.some(isSelectable) &&
    (text.trim() !== "" || field !== undefined || recent !== undefined);
  /* THE WAY INTO THE BUILDER, under what is offered: whoever typed a question the bar cannot
     write —a range, a group of three, «ninguna línea con…»— is looking at this list when they
     find out. It was only at the foot of the panel, behind another button. */
  if (isOpen && hasBuilder && !asTags && field === undefined)
    rows.push({ kind: "advanced", id: "a:advanced" });

  const name = text.startsWith("#") ? text.slice(1) : text;
  const completion =
    isOpen && field === undefined ? completionOf(name, suggestions) : undefined;

  const marked = rows.findIndex((one) => one.id === activeId && isSelectable(one));
  const active = marked >= 0 ? marked : rows.findIndex(isSelectable);

  /* What is marked goes back to the first when what is offered changes: leaving the mark on the
     fourth row while you keep writing makes Enter take something that is no
     longer what the screen says. Only what `suggest` offers counts — records arriving under an
     unfolded row do not move the mark. */
  const shown = suggestions.map((one) => one.id).join("\u0000");
  useEffect(() => {
    setActiveId(null);
  }, [shown]);

  return {
    suggestions,
    rows,
    isOpen,
    asTags,
    active,
    activeRow: rows[active],
    unfolded,
    unfoldedId,
    completion,
    /** What is left to write of the name being completed. */
    ghost: completion?.label.slice(name.length),
    mark: setActiveId,
    /** Marks the row `by` places away, skipping what cannot be chosen; it wraps around. */
    move: (by: 1 | -1) => {
      const count = rows.length;
      for (let step = 1; step <= count; step++) {
        const next = rows[(active + by * step + count * step) % count];
        if (next === undefined || !isSelectable(next)) continue;
        setActiveId(next.id);
        return;
      }
    },
    unfold: setUnfoldedId,
    /** Closes what is unfolded and goes back to its row. */
    fold: (row: string) => {
      setActiveId(row);
      setUnfoldedId(null);
    },
    /** Opens or closes what is under a row; the mark stays on the row. */
    toggle: (row: string) => {
      setUnfoldedId((current) => (current === row ? null : row));
      setActiveId(row);
    },
  };
}

export type SearchOffer = ReturnType<typeof useSearchOffer>;
