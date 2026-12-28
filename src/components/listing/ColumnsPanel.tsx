"use client";

import type {
  ColumnArrange,
  ColumnControl,
} from "@sincpro/web-ui/components/listing/columns";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { menuTriggerClasses } from "@sincpro/web-ui/primitives/menu/classes";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import {
  arrangeColumns,
  clampColumnWidth,
  COLUMN_WIDTH_STEP,
  STARTING_COLUMN_WIDTH,
} from "@sincpro/web-ui/primitives/table/columnLayout";
import { useRowReorder } from "@sincpro/web-ui/primitives/table/rowReorder";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { ChevronDown, Columns3, Pin, RotateCcw } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { Button as AriaButton, Dialog, DialogTrigger } from "react-aria-components";

/**
 * The columns of a list, arranged by whoever reads it: which ones are shown, in what order,
 * which stay at the left while the rest scrolls.
 *
 * Context: it is the columns submenu when the table can be arranged — the same button, in the
 * same place — because «which ones» and «in what order» are one question to the person: they
 * open it to make the list theirs. The order is changed with the grip every table of the
 * system moves its rows with (`useRowReorder`): dragged, or Alt + ↑ / ↓.
 *
 * The widths are dragged on the table itself, where they are seen; from the keyboard, Alt +
 * ← / → on the same grip narrows and widens the column, and the new width is said.
 */
export function ColumnsPanel({
  control,
  arrange,
  surface,
}: {
  control: ColumnControl;
  arrange: ColumnArrange;
  surface?: Surface;
}) {
  const copy = useUiCopy();
  const ground = useSurface(surface);
  const panel = useRef<HTMLElement>(null);
  const [said, setSaid] = useState("");
  const columns = arrangeColumns(control.columns ?? [], arrange.layout);
  const pinned = new Set(arrange.layout.pinned ?? []);
  const reorder = useRowReorder({
    order: columns.map((column) => column.id),
    onReorder: arrange.move,
  });

  const widen = (id: string, label: string) => (event: KeyboardEvent) => {
    if (!event.altKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const from = arrange.layout.widths?.[id] ?? STARTING_COLUMN_WIDTH;
    const width = clampColumnWidth(
      from + (event.key === "ArrowRight" ? COLUMN_WIDTH_STEP : -COLUMN_WIDTH_STEP),
    );
    arrange.resize(id, width);
    setSaid(
      fillCopy(copy.frame.columnWidth, {
        column: label,
        width: numberFormat(copy.locale).format(width),
      }),
    );
  };

  return (
    <DialogTrigger>
      <AriaButton
        data-ui="menu.trigger"
        className={({ isPressed, isFocusVisible }) =>
          menuTriggerClasses({
            surface: ground,
            active: control.changed,
            open: isPressed,
            focusVisible: isFocusVisible,
          })
        }
      >
        <Columns3 className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
        {copy.frame.columns}
        <ChevronDown className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
      </AriaButton>
      <Popover placement="bottom start">
        <Dialog
          ref={panel}
          aria-label={copy.frame.columns}
          className="max-h-[inherit] min-w-64 overflow-auto p-2 outline-0"
        >
          <table data-ui="columns-panel" className="w-full border-separate border-spacing-0">
            <caption className="sr-only">{copy.frame.columns}</caption>
            <tbody {...reorder.body}>
              {columns.map((column) => {
                const required = control.isRequired(column.id);
                const shown = control.isVisible(column.id);
                const line = reorder.line(column.id);
                return (
                  <tr
                    key={column.id}
                    data-row-id={column.id}
                    className="group/row"
                    onKeyDown={widen(column.id, column.label)}
                  >
                    <td className={`w-0 py-1 ${line}`}>
                      {reorder.grip(column.id, {
                        label: fillCopy(copy.frame.moveColumn, { column: column.label }),
                        title: copy.frame.moveColumnHint,
                        keys: "Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight",
                      })}
                    </td>
                    <td className={`w-0 px-2 py-1 ${line}`}>
                      <span className="flex items-center">
                        <SelectBox
                          label={fillCopy(copy.frame.showColumn, { column: column.label })}
                          checked={shown}
                          disabled={required}
                          onChange={() => control.toggle(column.id)}
                        />
                      </span>
                    </td>
                    <th
                      scope="row"
                      className={`py-1 pr-4 text-left text-meta font-normal ${shown ? "text-ink" : "text-muted"} ${line}`}
                    >
                      {column.label}
                      {required ? (
                        <span className="ml-2 text-micro text-muted">
                          {copy.frame.required}
                        </span>
                      ) : null}
                    </th>
                    <td className={`w-0 py-1 ${line}`}>
                      <IconButton
                        size="sm"
                        icon={Pin}
                        label={fillCopy(copy.frame.pinColumn, { column: column.label })}
                        aria-pressed={pinned.has(column.id)}
                        onClick={() => arrange.pin(column.id, !pinned.has(column.id))}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mt-2 border-t border-line pt-2">
            <Button
              size="sm"
              role="ghost"
              icon={RotateCcw}
              disabled={!control.changed}
              /* The button goes off once there is nothing to give back, and a disabled button
                 drops the focus on the page: Escape no longer closed the panel. */
              onClick={() => {
                panel.current?.focus();
                arrange.reset();
              }}
            >
              {copy.frame.resetColumns}
            </Button>
          </div>
          <span role="status" className="sr-only">
            {said}
          </span>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
