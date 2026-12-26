/**
 * What a control that CHOOSES hears, and whether the choice may be left empty.
 *
 * With `clearable`, the control offers a way to empty itself and `onChange` hears `null` — «nothing
 * chosen» — through the same door as every other choice. Without it —an obligatory field— the
 * choice changes and never goes, and the type says so: `null` cannot arrive. Where it is only known
 * while it runs (`clearable={!required}`), it may arrive.
 *
 * Context: a picker said «emptied» with `onClear` and a date with `onChange(null)`. A form that
 * stores what `onChange` gives saved the date and lost the picker: the × emptied the box on the
 * screen and the record kept the customer. One value has one way to change (docs/API.md).
 *
 * It is one object and not a union of two: an application wraps a picker —«its» customers—, and
 * `Omit` of a union loses which `onChange` goes with which `clearable`.
 */
export type Clearable<Value, MayBeEmpty extends boolean = false> = {
  clearable?: MayBeEmpty;
  onChange?: (next: MayBeEmpty extends true ? Value | null : Value) => void;
};

/** The two things a control does with it: say a choice, and empty itself. No `clear` when it is
 *  obligatory or nobody listens. */
export function choiceOf<Value>({
  clearable,
  onChange,
}: {
  clearable?: boolean | undefined;
  onChange?: ((next: never) => void) | undefined;
}): { choose: ((next: Value) => void) | undefined; clear: (() => void) | undefined } {
  // `Clearable` ties the two together where the control is written: one that may be left empty
  // was given an `onChange` that takes `null`, and only that one is ever told it.
  const hear = onChange as ((next: Value | null) => void) | undefined;
  return {
    choose: hear,
    clear: clearable === true && hear !== undefined ? () => hear(null) : undefined,
  };
}
