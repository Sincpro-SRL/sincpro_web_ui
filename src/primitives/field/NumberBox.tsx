"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useShortcutGroup } from "@sincpro/web-ui/foundations/shortcut";
import { readSum, sumOpenedBy } from "@sincpro/web-ui/foundations/sum";
import { useTypedMark } from "@sincpro/web-ui/primitives/field/useTypedMark";
import { useWrittenEarly } from "@sincpro/web-ui/primitives/field/useWrittenEarly";
import {
  type ChangeEvent,
  type KeyboardEvent,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Input, NumberFieldStateContext } from "react-aria-components";

/* ==================================================================== *
 *  THE BOX OF A NUMBER — where it is typed, or worked out.
 *
 *  Context: React Aria's field takes the characters of ONE number and refuses the rest, which is
 *  right until the amount is «1250 * 1,13». A sign after the number, «(» or «=» turns the box into
 *  the sum: it is typed as on a calculator, what it comes to is said beside it where there is
 *  room, and `Enter` or leaving the field writes it — through the field's own `commit`, so its
 *  minimum, its step and its decimals are applied as to a typed one. `Escape` drops the sum and
 *  leaves the number.
 *
 *  ── The same input, never another one ───────────────────────────────
 *
 *  Swapping it for a text box would take the focus out and back, and a row that commits when it
 *  loses the focus would commit half a sum. So while there is one, the box around it keeps the
 *  field from hearing what is typed: its guard on the characters, its arrows and its wheel.
 *
 *  ── What cannot be read is not guessed ──────────────────────────────
 *
 *  «12 cajas» or a division by zero says no number: `Enter` keeps the text and marks it, and
 *  leaving the field drops it — as the field drops a lone «-».
 * ==================================================================== */

/** What the field does with these keys is about its number, and a sum has none yet. */
const STEPS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];

export function NumberBox({
  describedBy,
  placeholder,
}: {
  describedBy: string | undefined;
  placeholder: string | undefined;
}) {
  const copy = useUiCopy();
  const field = useContext(NumberFieldStateContext);
  const [begun, setBegun] = useState<{ text: string; over: number } | null>(null);
  const [isRefused, setRefused] = useState(false);
  const frame = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const figures = numberFormat(copy.locale, {
    useGrouping: false,
    maximumFractionDigits: 10,
  });
  useShortcutGroup({
    title: copy.shortcuts.number,
    shortcuts: [{ label: copy.shortcuts.sum, keys: ["+", "-", "*", "/"] }],
  });
  /* Over another number —stepped, or changed from outside— the sum is about nothing. */
  const sum =
    begun !== null && Object.is(begun.over, field?.numberValue) ? begun.text : undefined;
  const isOpen = sum !== undefined;
  const total = sum === undefined ? null : readSum(sum, copy.locale);
  const mark = useTypedMark(frame, field, { locale: copy.locale, isOff: isOpen });
  /* A number is written on leaving the box: whoever is still in it goes on typing. */
  useWrittenEarly(box, (written) =>
    box.current?.matches(":focus") ? field?.setInputValue(written) : field?.commit(written),
  );

  useEffect(() => {
    const node = frame.current;
    if (!isOpen || node === null) return;
    const keep = (event: Event) => event.stopPropagation();
    node.addEventListener("beforeinput", keep, true);
    node.addEventListener("wheel", keep, { capture: true, passive: true });
    return () => {
      node.removeEventListener("beforeinput", keep, true);
      node.removeEventListener("wheel", keep, true);
    };
  }, [isOpen]);

  const go = (text: string | null) => {
    setRefused(false);
    setBegun(text === null || field === null ? null : { text, over: field.numberValue });
  };
  const write = () => {
    if (total !== null) field?.commit(figures.format(total));
    go(null);
  };

  const open = (event: KeyboardEvent<HTMLSpanElement>) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || field === null) return;
    const { selectionStart, selectionEnd, value } = input;
    const isReplaced = value !== "" && selectionStart === 0 && selectionEnd === value.length;
    // «Bs 5»: before the figure, not only before the first letter.
    const isBefore = (selectionEnd ?? value.length) <= value.search(/\p{Nd}/u);
    // A percentage is held as 0,13 and written 13.
    const number = field.numberValue * (value.includes("%") ? 100 : 1);
    const written = Number.isNaN(number) ? "" : figures.format(number);
    const text = sumOpenedBy(event.key, { written, isReplaced, isBefore });
    if (text === null) return;
    event.preventDefault();
    event.stopPropagation();
    go(text);
  };
  const onKeyDownCapture = (event: KeyboardEvent<HTMLSpanElement>) => {
    mark.onKey(event);
    const isTyped = !event.ctrlKey || event.getModifierState("AltGraph");
    if (event.nativeEvent.isComposing || event.metaKey || !isTyped) return;
    if (!isOpen) return open(event);
    if (STEPS.includes(event.key)) return event.stopPropagation();
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") go(null);
    else if (total === null && sum.trim() !== "") setRefused(true);
    else write();
  };
  const onChangeCapture = (event: ChangeEvent<HTMLInputElement>) => {
    if (!isOpen) return mark.onType(event.target);
    event.stopPropagation();
    if (event.target.value !== "") return go(event.target.value);
    // Everything erased is a field left empty, not a sum of nothing.
    go(null);
    field?.setInputValue("");
  };

  return (
    <span
      ref={frame}
      onKeyDownCapture={onKeyDownCapture}
      onChangeCapture={onChangeCapture}
      onPasteCapture={mark.onPaste}
      onBlurCapture={mark.onLeave}
      className="@container flex h-full min-w-0 flex-1 items-center"
    >
      <Input
        ref={box}
        aria-describedby={describedBy}
        placeholder={placeholder}
        {...(isOpen
          ? { value: sum, onBlur: write, "aria-invalid": isRefused || undefined }
          : {})}
        className={`h-full min-w-0 flex-1 bg-transparent px-2.5 [text-align:inherit] text-meta tabular-nums outline-0 placeholder:text-muted disabled:cursor-not-allowed ${isRefused ? "text-bad" : "text-ink"}`}
      />
      {total === null ? null : (
        <output className="hidden shrink-0 pr-2.5 text-meta text-muted tabular-nums @3xs:block">
          = {figures.format(total)}
        </output>
      )}
    </span>
  );
}
