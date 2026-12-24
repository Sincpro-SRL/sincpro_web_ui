"use client";

import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  FieldBoundary,
  type FormMode,
  useFieldIds,
  useFormMode,
} from "@sincpro/web-ui/foundations/form";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { controlTriggerStyles } from "@sincpro/web-ui/primitives/field/aria";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import type { LucideIcon } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Button as AriaButton, Dialog, DialogTrigger } from "react-aria-components";

/** What every control chosen in a floating panel takes from the form around it. */
export type PopoverControl = {
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** What an empty one says. */
  placeholder?: string;
  /** The name when it is NOT inside a `Field` — a report's bar, a cell. */
  "aria-label"?: string;
  /** Forces the mode. By default it inherits the form's: in read mode it draws the value. */
  mode?: FormMode;
  /** Leaves the field empty. Without it —an obligatory field— the choice changes, never goes. */
  onClear?: () => void;
};

/**
 * A control whose value is chosen in a panel that is not a list of lines — a grid of months, a
 * hierarchy —: the box of the system with what is chosen, and the panel on the system's popover.
 *
 * Context: internal, so that the next control of this kind cannot be born with another name for
 * the screen reader, another focus or another way to close. The field's name does not reach the
 * panel: a search box inside it is not «Cuenta», it is the search.
 */
export function PopoverField({
  control,
  shown,
  text,
  placeholder,
  icon: Icon,
  clearable = shown !== null,
  children,
}: {
  control: PopoverControl;
  /** What is chosen, as the box draws it; `null` when nothing is. */
  shown: ReactNode;
  /** The same, as text: what the read mode says. */
  text: string;
  placeholder: string;
  icon: LucideIcon;
  /** Whether there is something to take away. By default, when something is shown. */
  clearable?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const { id, labelledBy, describedBy, invalid } = useFieldIds(control);
  const copy = useUiCopy();
  const own = useId();
  const [open, setOpen] = useState(false);
  if (useFormMode(control.mode) === "read") return <ReadValue value={text} />;
  const empty = shown === null;
  const { onClear } = control;
  return (
    <AriaLocale>
      <DialogTrigger isOpen={open} onOpenChange={setOpen}>
        <AriaButton
          id={id}
          data-ui="control"
          /* Its name is the field's and what is chosen: «Período, octubre de 2026». */
          aria-labelledby={`${labelledBy ?? `${own}-name`} ${own}-value`}
          aria-describedby={describedBy}
          isDisabled={control.disabled}
          className={(state) => controlTriggerStyles({ ...state, isInvalid: invalid })}
        >
          {labelledBy !== undefined ? null : (
            <span id={`${own}-name`} className="sr-only">
              {control["aria-label"]}
            </span>
          )}
          <span
            id={`${own}-value`}
            className={`flex min-w-0 flex-1 ${empty ? "text-muted" : ""}`}
          >
            {empty ? <span className="truncate">{placeholder}</span> : shown}
          </span>
          <Icon
            aria-hidden
            className="size-(--size-icon-md) shrink-0 text-muted"
            strokeWidth={2}
          />
        </AriaButton>
        <Popover placement="bottom start">
          <Dialog
            aria-label={placeholder}
            className="flex max-h-[inherit] flex-col outline-0"
          >
            <FieldBoundary>
              {children(() => setOpen(false))}
              {onClear === undefined || !clearable ? null : (
                <div className="border-t border-line p-2">
                  <Button
                    size="sm"
                    role="ghost"
                    onClick={() => {
                      onClear();
                      setOpen(false);
                    }}
                  >
                    {copy.picker.clear}
                  </Button>
                </div>
              )}
            </FieldBoundary>
          </Dialog>
        </Popover>
      </DialogTrigger>
    </AriaLocale>
  );
}
