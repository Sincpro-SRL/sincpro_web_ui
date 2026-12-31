"use client";

import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { type ControlProps, useControl, useFormMode } from "@sincpro/web-ui/foundations/form";
import { type ChoiceOption, labelOf } from "@sincpro/web-ui/primitives/choice/options";
import {
  FieldButton,
  FieldGroup,
  listOptionStyles,
} from "@sincpro/web-ui/primitives/field/aria";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { useFirstMarked } from "@sincpro/web-ui/primitives/picker/useFirstMarked";
import { Check, ChevronDown } from "lucide-react";
import { useContext } from "react";
import {
  ComboBox as AriaComboBox,
  ComboBoxStateContext,
  Input,
  ListBox,
  ListBoxItem,
  useFilter,
} from "react-aria-components";

/* The row every list dropped from a field shares — Select, Suggest and this one. */
const option = listOptionStyles;

export type ComboBoxProps = ControlProps & {
  /** The chosen option's `value`, or `null` when nothing is chosen. */
  value: string | null;
  onChange?: (next: string | null) => void;
  options: readonly ChoiceOption[];
  placeholder?: string;
};

/**
 * One of a closed list, found by typing: a country, a currency, a tax regime, a unit.
 *
 * Context: a `Select` makes you scroll a list you already know the name in; here you type
 * three letters of it. The filter is React Aria's `contains` in the locale of the copy table
 * (`AriaLocale`), so «jose» finds «José» and the comparison does not depend on the browser.
 * It finds an option by what it SHOWS and by what it IS: its label, its muted line, and its
 * value — a state found as «Pagada» or as `paid`, a currency as «Boliviano» or as `BOB`.
 * The value is the option's `value` string — what the backend stores — never React Aria's
 * `Key`. The first option found is marked while typing, and `Enter` and `Tab` take it: «bol» and
 * `Tab` is the whole gesture.
 *
 * The four ways to choose, and which is which:
 *   - `Select`    a short closed list (a handful): open it and read it.
 *   - `ComboBox`  a long closed list already in memory (tens to a few hundred): type three
 *                 letters; one muted line under the name is enough to tell two apart.
 *   - `Picker`    a RECORD — a customer, a product — among thousands: rows with face, facts
 *                 and widgets, «Buscar más…», create, and opening the chosen one.
 *   - `Suggest`   free text that proposes what already exists without forbidding a new one.
 *
 * When nothing matches, the list simply closes: an empty floating box tells nothing the
 * unchanged field does not, and the system has no "no results" sentence of its own here.
 */
export function ComboBox({ mode, ...props }: ComboBoxProps) {
  /* Read mode draws the LABEL: the value is the backend's key, the label is what the form
     promised to show. */
  if (useFormMode(mode) === "read") {
    return <ReadValue value={labelOf(props.options, props.value)} />;
  }
  /* The filter reads the locale from React Aria's context, so the box that provides it has
     to be ABOVE the component that asks for it. */
  return (
    <AriaLocale>
      <EditableComboBox {...props} />
    </AriaLocale>
  );
}

/** Marks the first option that says what is typed. Drawn inside the combobox, which knows it: its
 *  button lists them all, also over a text that none of them says. */
function FirstFound({
  options,
  chosen,
  found,
}: {
  options: readonly ChoiceOption[];
  chosen: string;
  found: (shown: string, typed: string) => boolean;
}) {
  const typed = useContext(ComboBoxStateContext)?.inputValue.trim() ?? "";
  const first =
    typed === "" || typed === chosen
      ? undefined
      : options.find((one) => one.disabled !== true && found(one.label, typed));
  useFirstMarked(first?.value ?? null);
  return null;
}

function EditableComboBox({
  value,
  onChange,
  options,
  placeholder,
  ...control
}: Omit<ComboBoxProps, "mode">) {
  const { controlProps, describedBy } = useControl(control);
  const { contains } = useFilter({ sensitivity: "base" });
  /* React Aria filters by the text an option shows; its value and its muted line are read
     back from it — the same options every render, so the map is the options'. */
  const byLabel = new Map(options.map((one) => [one.label, one]));
  const found = (shown: string, typed: string) => {
    if (contains(shown, typed)) return true;
    const option = byLabel.get(shown);
    return (
      option !== undefined &&
      (contains(option.value, typed) ||
        (option.description !== undefined && contains(option.description, typed)))
    );
  };
  return (
    <AriaComboBox
      {...controlProps}
      aria-describedby={describedBy}
      /* `defaultItems` and not `items`: with `items` React Aria hands the filtering to the
         consumer. These are the same options every render — only the filtering is React
         Aria's. */
      defaultItems={options}
      value={value}
      onChange={(next) => onChange?.(next === null ? null : String(next))}
      defaultFilter={found}
      className="w-full"
    >
      <FirstFound options={options} chosen={labelOf(options, value) ?? ""} found={found} />
      <FieldGroup>
        <Input
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-meta text-ink outline-0 placeholder:text-muted disabled:cursor-not-allowed"
        />
        <FieldButton className="mr-1">
          <ChevronDown aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
        </FieldButton>
      </FieldGroup>
      {/* As wide as the field, because the list continues it: a narrower list reads as a
          menu of something else, a wider one hides the next field for no reason. */}
      <Popover placement="bottom start" className="w-(--trigger-width)">
        <ListBox items={options} className="max-h-[inherit] overflow-auto p-1 outline-0">
          {(item) => (
            <ListBoxItem
              id={item.value}
              textValue={item.label}
              isDisabled={item.disabled}
              className={option}
            >
              {({ isSelected }) => (
                <>
                  {/* Named by everything it shows — label and description — like the
                      Picker's options: a label slot left the description shown but unsaid. */}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`truncate ${isSelected ? "font-medium" : ""}`}>
                      {item.label}
                    </span>
                    {item.description === undefined ? null : (
                      <span className="truncate text-micro text-muted">
                        {item.description}
                      </span>
                    )}
                  </span>
                  <span className="flex size-(--size-icon-md) shrink-0 items-center justify-center">
                    {isSelected ? (
                      <Check
                        aria-hidden
                        className="size-(--size-icon-md) text-primary forced-colors:text-[HighlightText]"
                        strokeWidth={2}
                      />
                    ) : null}
                  </span>
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaComboBox>
  );
}
