"use client";

import { columnText, filterLines } from "@sincpro/web-ui/components/lines/lines";
import type { LineItemsProps } from "@sincpro/web-ui/components/lines/types";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useMemo, useState } from "react";

export type LineSearch<T> = {
  query: string;
  setQuery: (query: string) => void;
  /** Whether there are enough lines for a search box to answer something. */
  isOffered: boolean;
  /** The lines on screen. A search leaves only lines: a section with none of its own left
   *  would be a title over nothing. */
  shown: readonly T[];
  /** «12 líneas», or «3 de 12» while searching. Sections and notes are not lines. */
  summary: string;
};

/** What of the lines is on screen, and how that is said. */
export function useLineSearch<T>({
  lines,
  columns,
  structure,
  searchText,
  searchFrom = 8,
}: Pick<
  LineItemsProps<T>,
  "lines" | "columns" | "structure" | "searchText" | "searchFrom"
>): LineSearch<T> {
  const copy = useUiCopy();
  const [query, setQuery] = useState("");
  const count =
    structure === undefined
      ? lines.length
      : lines.filter((line) => structure.kind(line) === "line").length;
  const isOffered = count > searchFrom;
  const wanted = isOffered ? query.trim() : "";
  const shown = useMemo(() => {
    if (wanted === "") return lines;
    const found = filterLines(
      lines,
      wanted,
      searchText ?? ((line) => columns.map((column) => columnText(column, line)).join(" ")),
      copy.locale,
    );
    return structure === undefined
      ? found
      : found.filter((line) => structure.kind(line) === "line");
  }, [lines, columns, searchText, wanted, copy.locale, structure]);
  const written = (amount: number) => numberFormat(copy.locale).format(amount);

  return {
    query,
    setQuery,
    isOffered,
    shown,
    summary:
      wanted === ""
        ? fillCopy(count === 1 ? copy.lineItems.one : copy.lineItems.many, {
            count: written(count),
          })
        : fillCopy(copy.lineItems.shown, {
            shown: written(shown.length),
            count: written(count),
          }),
  };
}
