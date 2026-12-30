"use client";

import { decimalMark, numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { readNumber } from "@sincpro/web-ui/foundations/pastedValue";
import { asRead } from "@sincpro/web-ui/foundations/typedMark";
import { type ClipboardEvent, type RefObject, useEffect, useRef } from "react";
import type { NumberFieldState } from "react-aria-components";

/* ==================================================================== *
 *  THE DOT OF THE KEYPAD — «5.02» is five and two cents, whatever the language.
 *
 *  React Aria drops the mark of the thousands wherever it is, so in Spanish «5.02» was 502. A dot
 *  typed by hand is written as the mark of the decimals, and goes back to be the one of the
 *  thousands when three digits follow it (`asRead`): the box always shows what will be read. The one
 *  of the numeric keypad is always of the decimals, and what is pasted is read by `readNumber`.
 *
 *  The marks the FIELD wrote are not touched: «1.200» without its last zero is 120.
 * ==================================================================== */
export function useTypedMark(
  frame: RefObject<HTMLElement | null>,
  field: NumberFieldState | null,
  { locale, isOff }: { locale: string; isOff: boolean },
) {
  /* The text of the box while its last mark was typed by hand. */
  const byHand = useRef<string | null>(null);
  const isFromKeypad = useRef(false);
  const latest = useLatest({ field, locale, isOff });

  useEffect(() => {
    const node = frame.current;
    if (node === null) return;
    const write = (event: InputEvent) => {
      const { field, locale, isOff } = latest.current;
      const input = event.target;
      if (isOff || field === null || !(input instanceof HTMLInputElement)) return;
      if (event.data !== "." && event.data !== ",") return;
      byHand.current = null;
      const decimal = decimalMark(locale);
      if (event.data === decimal) return;
      const [from, to] = [input.selectionStart ?? 0, input.selectionEnd ?? 0];
      const next = `${input.value.slice(0, from)}${decimal}${input.value.slice(to)}`;
      /* It has its decimals already, or takes none: the dot can only be of the thousands. */
      if (!field.validate(next)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!isFromKeypad.current) byHand.current = next;
      input.setRangeText(decimal, from, to, "end");
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    };
    node.addEventListener("beforeinput", write, true);
    return () => node.removeEventListener("beforeinput", write, true);
  }, [frame, latest]);

  return {
    /** Before any key: which keyboard it comes from, and whether the number is written. */
    onKey: ({ code, key }: { code: string; key: string }) => {
      isFromKeypad.current = code === "NumpadDecimal";
      if (key === "Enter") byHand.current = null;
    },
    /** What was typed since: the mark is of the thousands or of the decimals as it reads now. */
    onType: (input: HTMLInputElement) => {
      if (byHand.current === null || byHand.current === input.value) return;
      /* Written again by the field in between: its marks are its own. */
      if (byHand.current !== field?.inputValue) {
        byHand.current = null;
        return;
      }
      const read = asRead(input.value, locale);
      const at = [...read].findIndex((one, index) => one !== input.value[index]);
      if (at >= 0) input.setRangeText(read[at]!, at, at + 1, "preserve");
      byHand.current = read;
    },
    onLeave: () => {
      byHand.current = null;
    },
    /** Over the whole number: what a spreadsheet or a bank copies. */
    onPaste: (event: ClipboardEvent<HTMLElement>) => {
      const input = event.target;
      if (isOff || field === null || !(input instanceof HTMLInputElement)) return;
      const isWhole = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      const number = readNumber(event.clipboardData.getData("text/plain"), locale);
      if (!isWhole || number === null) return;
      event.preventDefault();
      event.stopPropagation();
      const plain = { useGrouping: false, maximumFractionDigits: 10 };
      field.commit(numberFormat(locale, plain).format(number));
    },
  };
}
