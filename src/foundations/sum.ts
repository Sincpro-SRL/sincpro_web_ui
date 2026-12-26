import { readNumber } from "@sincpro/web-ui/foundations/pastedValue";

/* ==================================================================== *
 *  A SUM TYPED WHERE A NUMBER GOES — «1.250,50 * 1,13», read.
 *
 *  Context: the net of an invoice, the third of a freight, twelve boxes of twenty-four: whoever
 *  types amounts has a calculator beside the keyboard and copies its answer by hand, which is
 *  where the mistake is. The four operations and the parentheses, with the numbers as the
 *  person's language writes them (`readNumber`), and `null` for what is no sum: nothing is
 *  guessed, and nothing is ever run as code.
 *
 *  Plain and without `"use client"`, as `pastedValue`.
 * ==================================================================== */

/** The signs a sum is written with, each to the one it means. */
const SIGNS: Readonly<Record<string, string>> = {
  "+": "+",
  "-": "-",
  "−": "-",
  "*": "*",
  x: "*",
  X: "*",
  "×": "*",
  "/": "/",
  "÷": "/",
  "(": "(",
  ")": ")",
};

type Part = number | string;

/** The numbers and the signs of the text, in order; `null` when something in it is neither. */
function partsOf(text: string, locale: string): Part[] | null {
  const parts: Part[] = [];
  let rest = text.replace(/\s/g, "");
  while (rest !== "") {
    const sign = SIGNS[rest[0]!];
    if (sign !== undefined) {
      parts.push(sign);
      rest = rest.slice(1);
      continue;
    }
    const figure = /^[\d.,'’]+/.exec(rest)?.[0];
    const number = figure === undefined ? null : readNumber(figure, locale);
    if (figure === undefined || number === null) return null;
    parts.push(number);
    rest = rest.slice(figure.length);
  }
  return parts;
}

/**
 * What a sum comes to, or `null` when it cannot be read:
 *
 *     readSum("1.250,50 * 2", "es-BO")   ->  2501
 *     readSum("(100 + 20) / 3", "en")    ->  40
 *     readSum("100 +", "en")             ->  100     (a sign with nothing after it adds nothing)
 *     readSum("(10 + 5", "en")           ->  15
 *     readSum("10 / 0", "en")            ->  null
 *     readSum("12 cajas", "es-BO")       ->  null
 */
export function readSum(text: string, locale: string): number | null {
  const parts = partsOf(text, locale);
  if (parts === null) return null;
  while (typeof parts.at(-1) === "string" && parts.at(-1) !== ")") parts.pop();
  let at = 0;

  function one(): number {
    const part = parts![at++];
    if (typeof part === "number") return part;
    if (part === "-") return -one();
    if (part === "+") return one();
    if (part !== "(") return Number.NaN;
    const inside = added();
    // The one left open is closed where the sum ends.
    if (at < parts!.length && parts![at++] !== ")") return Number.NaN;
    return inside;
  }
  function multiplied(): number {
    let total = one();
    while (parts![at] === "*" || parts![at] === "/")
      total = parts![at++] === "*" ? total * one() : total / one();
    return total;
  }
  function added(): number {
    let total = multiplied();
    while (parts![at] === "+" || parts![at] === "-")
      total = parts![at++] === "+" ? total + multiplied() : total - multiplied();
    return total;
  }

  const total = added();
  if (at < parts.length || !Number.isFinite(total)) return null;
  // 0,1 + 0,2 is 0,3: what the machine adds of its own is past the tenth decimal.
  return Number(total.toFixed(10));
}

/**
 * The sum a key opens over the number in hand, or `null` when the key only types: a sign after a
 * number goes on from it, «(» and «=» start one. «-» before the number, with everything
 * selected, or with nothing written, is the sign of a negative.
 */
export function sumOpenedBy(
  key: string,
  {
    written,
    isReplaced,
    isBefore = false,
  }: { written: string; isReplaced: boolean; isBefore?: boolean },
): string | null {
  if (key === "=") return "";
  if (key === "(") return "(";
  if (key === ")" || SIGNS[key] === undefined || written === "") return null;
  return SIGNS[key] === "-" && (isReplaced || isBefore) ? null : `${written}${key}`;
}
