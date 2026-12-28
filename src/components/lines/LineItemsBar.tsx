"use client";

import type { LineSearch } from "@sincpro/web-ui/components/lines/useLineSearch";
import type { ColumnControl } from "@sincpro/web-ui/components/listing/columns";
import { ColumnsMenu } from "@sincpro/web-ui/components/listing/ColumnsMenu";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { FieldIdsContext } from "@sincpro/web-ui/foundations/form";
import { SearchField } from "@sincpro/web-ui/primitives/choice/SearchField";
import { type ReactNode, useId } from "react";

/** Over the lines: the search when there are enough to need one, how many there are, which
 *  columns are on screen, and the way to add. */
export function LineItemsBar<T>({
  search,
  columns,
  add,
}: {
  search: LineSearch<T>;
  columns: ColumnControl;
  add: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
      {search.isOffered ? (
        <LineSearchField query={search.query} onQueryChange={search.setQuery} />
      ) : null}
      <span className="text-meta text-muted tabular-nums" aria-live="polite">
        {search.summary}
      </span>
      {columns.hasOptional || add !== null ? (
        <span className="ml-auto flex items-center gap-2">
          <ColumnsMenu control={columns} />
          {add}
        </span>
      ) : null}
    </div>
  );
}

function LineSearchField({
  query,
  onQueryChange,
}: {
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const copy = useUiCopy();
  const labelId = useId();
  return (
    <div className="w-full max-w-(--container-search) min-w-0 flex-1">
      <span id={labelId} className="sr-only">
        {copy.lines.search}
      </span>
      {/* Named through the field context, the way a control inside a `Field` is — the label is
          read aloud and not drawn: the placeholder already says it on screen. */}
      <FieldIdsContext.Provider
        value={{ id: `${labelId}-input`, labelId, describedBy: undefined, invalid: false }}
      >
        <SearchField value={query} onChange={onQueryChange} placeholder={copy.lines.search} />
      </FieldIdsContext.Provider>
    </div>
  );
}
