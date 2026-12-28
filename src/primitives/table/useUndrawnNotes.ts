"use client";

import { NoteRegistryContext } from "@sincpro/web-ui/primitives/field/note";
import { lineWarnings } from "@sincpro/web-ui/primitives/table/editLine";
import type { LineEntry } from "@sincpro/web-ui/primitives/table/editRules";
import type { EditableTableProps } from "@sincpro/web-ui/primitives/table/editTypes";
import { noteOf } from "@sincpro/web-ui/primitives/table/lineParts";
import { type ReactNode, useContext, useLayoutEffect, useRef } from "react";

/**
 * The notes of the rows the window does not draw.
 *
 * Context: a drawn row's mark registers its note with the record (`NoteCard`); one scrolled out
 * of the window would vanish from the record's activity — «2 warnings» for a document that has
 * nine. The table registers those itself, and «take me there» brings the row into the window. On
 * every render, like a `NoteCard`: a drawn row's card takes over its note, and gives it back when
 * it leaves.
 */
export function useUndrawnNotes<T>({
  table,
  entries,
  drawn,
  isBand,
  reveal,
}: {
  table: Pick<EditableTableProps<T>, "columns" | "getRowId" | "flag" | "cellState">;
  entries: readonly LineEntry<T>[];
  /** The positions the window draws; `null` when every row is drawn. */
  drawn: ReadonlySet<number> | null;
  isBand: (row: T) => boolean;
  reveal: (index: number) => void;
}) {
  const registry = useContext(NoteRegistryContext);
  const registered = useRef<ReadonlySet<string>>(new Set());
  useLayoutEffect(() => {
    if (registry === null) return;
    const undrawn = new Set<string>();
    const theirs = new Set<string>();
    /* Every row drawn, there is nothing of theirs to keep — but the ones that just came into it
       have put theirs already, and only what nobody says any more is dropped. */
    if (drawn !== null || registered.current.size > 0) {
      for (const [index, entry] of entries.entries()) {
        if (entry.kind === "pile" || isBand(entry.row)) continue;
        for (const warning of lineWarnings(entry.row, table.getRowId(entry.row), table)) {
          if (drawn === null || drawn.has(index)) {
            theirs.add(warning.noteId);
            continue;
          }
          undrawn.add(warning.noteId);
          registry.put({
            id: warning.noteId,
            note: noteOf(warning.flag),
            owner: warning.flag.owner ?? wordsOf(table.columns[0]?.render(entry.row)),
            anchor: () => {
              reveal(index);
              return null;
            },
          });
        }
      }
    }
    for (const id of registered.current) {
      if (!undrawn.has(id) && !theirs.has(id)) registry.drop(id);
    }
    registered.current = undrawn;
  });
  useLayoutEffect(
    () => () => {
      for (const id of registered.current) registry?.drop(id);
    },
    [registry],
  );
}

/** A cell's value as words, when it is words: what a note belongs to when its row is not drawn
 *  to read it from. */
function wordsOf(value: ReactNode): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).slice(0, 60)
    : "";
}
