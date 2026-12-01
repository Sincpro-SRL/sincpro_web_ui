"use client";

import { byDensity, useDensity } from "@sincpro/web-ui/foundations/density";
import {
  type FieldIds,
  FieldIdsContext,
  type FormMode,
  useFormStyle,
} from "@sincpro/web-ui/foundations/form";
import { Switch } from "@sincpro/web-ui/primitives/choice/Switch";
import { Checkbox } from "@sincpro/web-ui/primitives/field/Checks";
import { useSheetLayout } from "@sincpro/web-ui/primitives/field/layout";
import { useId } from "react";

export type CheckFieldProps = {
  /** The sentence that IS its name: «Recibir el boletín por correo». */
  label: string;
  /** A line under it: what saying yes does. */
  hint?: string;
  checked: boolean;
  onChange?: (next: boolean) => void;
  /** A box (the default) or a switch. In the «settings» style it is always a switch: a
   *  settings row turns something on, it does not tick an item of a list. */
  control?: "checkbox" | "switch";
  disabled?: boolean;
  /** Forces the mode; by default the form's (read mode draws the answer). */
  mode?: FormMode;
};

/**
 * A yes/no whose sentence is its own name, as a row of a form.
 *
 * Context: a `Checkbox` inside a `Field` says its name twice («Boletín · Recibir el
 * boletín») and, in `FormSection columns`, sits under an empty label — the box at the height
 * of the neighbours' LABELS, not of their controls. This row keeps a label's height empty
 * above it (stacked), or the label column empty beside it (horizontal), so the box lines up
 * with the inputs next to it. In the «settings» style it is that style's row: the sentence
 * and its help on the left, the switch on the right, named by the sentence.
 */
export function CheckField({
  label,
  hint,
  checked,
  onChange,
  control = "checkbox",
  disabled = false,
  mode,
}: CheckFieldProps) {
  const d = useDensity();
  const settings = useFormStyle() === "settings";
  const horizontal = useSheetLayout() === "horizontal";
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const hintNode =
    hint === undefined ? null : (
      <p id={hintId} className="max-w-prose text-micro text-muted">
        {hint}
      </p>
    );

  if (settings) {
    /* The sentence names the switch the way a field's label does: through the field ids. */
    const ids: FieldIds = {
      id,
      labelId: `${id}-label`,
      label,
      describedBy: hintId,
      invalid: false,
    };
    return (
      <div
        data-ui="check-field"
        data-style="settings"
        className="flex min-w-0 items-start justify-between gap-6"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <label id={ids.labelId} htmlFor={id} className="text-meta font-medium text-ink">
            {label}
          </label>
          {hintNode}
        </div>
        <FieldIdsContext.Provider value={ids}>
          <span className="shrink-0">
            <Switch
              checked={checked}
              onChange={onChange}
              disabled={disabled}
              {...(mode === undefined ? {} : { mode })}
            />
          </span>
        </FieldIdsContext.Provider>
      </div>
    );
  }

  const answer =
    control === "switch" ? (
      <Switch
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        describedBy={hintId}
        {...(mode === undefined ? {} : { mode })}
      >
        {label}
      </Switch>
    ) : (
      <Checkbox
        checked={checked}
        onChange={onChange}
        label={label}
        disabled={disabled}
        describedBy={hintId}
        {...(mode === undefined ? {} : { mode })}
      />
    );
  /* Its own context: inside a `Field` by mistake it would be named twice. */
  const row = (
    <FieldIdsContext.Provider value={null}>
      <div className="flex min-h-(--size-control-md) items-center">{answer}</div>
      {hintNode}
    </FieldIdsContext.Provider>
  );

  if (horizontal) {
    return (
      <div data-ui="check-field" className="grid-label grid min-w-0 items-start gap-x-4">
        <span aria-hidden />
        <div className="flex min-w-0 flex-col gap-1">{row}</div>
      </div>
    );
  }
  /* The empty line is a label's, in its type: the box starts where the neighbours' inputs do. */
  return (
    <div
      data-ui="check-field"
      className={`flex min-w-0 flex-col ${byDensity(d, "gap-1", "gap-0.5")}`}
    >
      <span aria-hidden className="text-micro select-none">
        {" "}
      </span>
      <div className="flex min-w-0 flex-col gap-1">{row}</div>
    </div>
  );
}
