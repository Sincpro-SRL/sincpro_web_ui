"use client";

import type { ReactNode } from "react";

/** A value and its accessory. Only the accessory owns its presses. Clicking the
 * figure still activates the cell or opens the record. Give icon buttons a name. */
export function CellInline({ children, after }: { children: ReactNode; after: ReactNode }) {
  return (
    <span
      data-ui="cell-inline"
      className="inline-flex min-w-0 max-w-full items-center gap-1 align-middle"
    >
      <span className="min-w-0 truncate tabular-nums">{children}</span>
      <span
        data-ui="cell-inline.after"
        className="inline-flex shrink-0 items-center gap-1"
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {after}
      </span>
    </span>
  );
}
