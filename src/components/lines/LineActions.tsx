"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Pencil, Trash2 } from "lucide-react";
import { useId } from "react";

/**
 * What can be done with one line, at the end of its row: open it whole, take it away.
 *
 * Context: hidden until the row is hovered or holds focus, like `RowActions`: a pencil and a
 * trash can lit on each of twenty lines are forty invitations. They fade instead of
 * unmounting, so Tab still reaches them — and so would a finger, which has nothing to hover
 * with: there they are lit. Pressing them does not put the row into in-place
 * editing. They answer with the line's id, so the same two functions serve every line and a
 * letter written in one does not draw the rest again.
 */
export function LineActions({
  id,
  label,
  onEdit,
  onRemove,
}: {
  id: string;
  /** How the line is named, read beside each button. */
  label: string;
  onEdit: ((id: string) => void) | undefined;
  onRemove: ((id: string) => void) | undefined;
}) {
  const copy = useUiCopy();
  const labelId = useId();
  return (
    <span
      data-line={id}
      className="flex items-center justify-end gap-0.5 whitespace-nowrap opacity-0 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 focus-within:opacity-100 in-data-stacked:opacity-100 touch:opacity-100"
      onClick={(event) => event.stopPropagation()}
    >
      <span id={labelId} className="sr-only">
        {label}
      </span>
      {onEdit === undefined ? null : (
        <IconButton
          icon={Pencil}
          label={copy.lines.edit}
          aria-describedby={labelId}
          haspopup="dialog"
          onClick={() => onEdit(id)}
        />
      )}
      {onRemove === undefined ? null : (
        <IconButton
          icon={Trash2}
          label={copy.lines.remove}
          tone="danger"
          aria-describedby={labelId}
          onClick={() => onRemove(id)}
        />
      )}
    </span>
  );
}
